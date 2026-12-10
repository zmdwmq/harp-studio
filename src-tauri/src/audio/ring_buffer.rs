use std::cell::UnsafeCell;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};

/// 单生产者单消费者无锁环形缓冲（音频回调线程零锁零分配写入，后台线程消费）
pub(crate) struct SpscRing {
    buf: Box<[UnsafeCell<f32>]>,
    mask: usize,
    head: AtomicUsize,
    tail: AtomicUsize,
    overrun_count: AtomicU64,
}

unsafe impl Sync for SpscRing {}
unsafe impl Send for SpscRing {}

impl SpscRing {
    pub(crate) fn new(capacity_pow2: usize) -> Self {
        debug_assert!(capacity_pow2.is_power_of_two());
        let mut vec = Vec::with_capacity(capacity_pow2);
        for _ in 0..capacity_pow2 {
            vec.push(UnsafeCell::new(0.0));
        }
        Self {
            buf: vec.into_boxed_slice(),
            mask: capacity_pow2 - 1,
            head: AtomicUsize::new(0),
            tail: AtomicUsize::new(0),
            overrun_count: AtomicU64::new(0),
        }
    }

    #[inline]
    pub(crate) fn push(&self, val: f32) {
        let tail = self.tail.load(Ordering::Relaxed);
        let head = self.head.load(Ordering::Acquire);
        if tail.wrapping_sub(head) > self.mask {
            self.overrun_count.fetch_add(1, Ordering::Relaxed);
            return; // buffer full, drop rather than block audio thread
        }
        unsafe {
            *self.buf[tail & self.mask].get() = val;
        }
        self.tail.store(tail.wrapping_add(1), Ordering::Release);
    }

    pub(crate) fn drain_into(&self, out: &mut Vec<f32>) {
        let mut head = self.head.load(Ordering::Relaxed);
        let tail = self.tail.load(Ordering::Acquire);
        let avail = tail.wrapping_sub(head);
        if avail == 0 {
            return;
        }
        out.reserve(avail);
        while head != tail {
            let val = unsafe { *self.buf[head & self.mask].get() };
            out.push(val);
            head = head.wrapping_add(1);
        }
        self.head.store(head, Ordering::Release);
    }

    pub(crate) fn is_empty(&self) -> bool {
        self.head.load(Ordering::Acquire) == self.tail.load(Ordering::Acquire)
    }

    pub(crate) fn clear(&self) {
        let tail = self.tail.load(Ordering::Acquire);
        self.head.store(tail, Ordering::Release);
    }

    #[inline]
    pub(crate) fn pop(&self) -> Option<f32> {
        let head = self.head.load(Ordering::Relaxed);
        let tail = self.tail.load(Ordering::Acquire);
        if head == tail {
            return None;
        }
        let val = unsafe { *self.buf[head & self.mask].get() };
        self.head.store(head.wrapping_add(1), Ordering::Release);
        Some(val)
    }

    /// 若缓冲积压超过 max_keep 采样，则快进丢弃旧样本，防止耳返延迟随时间漂移
    #[inline]
    pub(crate) fn skip_to_max(&self, max_keep: usize) {
        let head = self.head.load(Ordering::Relaxed);
        let tail = self.tail.load(Ordering::Acquire);
        let avail = tail.wrapping_sub(head);
        if avail > max_keep {
            self.head
                .store(tail.wrapping_sub(max_keep), Ordering::Release);
        }
    }

    pub(crate) fn overrun_count(&self) -> u64 {
        self.overrun_count.load(Ordering::Relaxed)
    }

    pub(crate) fn reset_overruns(&self) {
        self.overrun_count.store(0, Ordering::Relaxed);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spsc_ring_fifo_wrap_and_skip_to_max() {
        let ring = SpscRing::new(8);
        for i in 1..=8 {
            ring.push(i as f32);
        }
        // Buffer full (capacity = 8), 9th item is dropped rather than blocking
        ring.push(99.0);
        assert_eq!(ring.overrun_count(), 1);
        assert_eq!(ring.pop(), Some(1.0));
        assert_eq!(ring.pop(), Some(2.0));

        // Wrap around
        ring.push(9.0);
        ring.push(10.0);
        let mut drained = Vec::new();
        ring.drain_into(&mut drained);
        assert_eq!(drained, vec![3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0]);
        assert!(ring.is_empty());

        // skip_to_max trims oldest stale samples
        for i in 1..=6 {
            ring.push(i as f32);
        }
        ring.skip_to_max(2);
        assert_eq!(ring.pop(), Some(5.0));
        assert_eq!(ring.pop(), Some(6.0));
        assert_eq!(ring.pop(), None);
        ring.reset_overruns();
        assert_eq!(ring.overrun_count(), 0);
    }
}
