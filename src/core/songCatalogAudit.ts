import { BLUES_CROSS_HARP_SONGS } from './bluesCrossHarpCourse';
import { CHROMATIC_GRADED_SONGS } from './chromaticSongLibrary';
import { HARMONICA_KEYS, type HarmonicaKey } from './harmonicaMap';
import { BUILTIN_FOLLOW_ALONG_PLUGIN } from './pluginSystem';
import { parseJianpuTab } from './tabParser';

export type SongLicenseCategory =
  | 'public_domain'
  | 'traditional_folk'
  | 'original_exercise';

export type BuiltInSongCollection =
  | 'follow_along'
  | 'chromatic_library'
  | 'blues_course';

export interface SongLicenseAuditEntry {
  id: string;
  collection: BuiltInSongCollection;
  sourceAttribution: string;
  license: SongLicenseCategory;
  licenseNote: string;
}

export interface SongCatalogAuditIssue {
  songId: string;
  collection: BuiltInSongCollection;
  reason: string;
}

export interface SongCatalogAuditReport {
  totalSongs: number;
  auditedSongs: number;
  byLicense: Record<SongLicenseCategory, number>;
  issues: SongCatalogAuditIssue[];
}

export const BUILTIN_SONG_LICENSE_REGISTRY: readonly SongLicenseAuditEntry[] = [
  // BUILTIN_FOLLOW_ALONG_PLUGIN.tabs (6)
  {
    id: 'tab_ode_to_joy',
    collection: 'follow_along',
    sourceAttribution: 'Ludwig van Beethoven (1824)',
    license: 'public_domain',
    licenseNote: 'Public domain classical theme, arranged for 10-hole harmonica by HarpStudio.',
  },
  {
    id: 'tab_twinkle_star',
    collection: 'follow_along',
    sourceAttribution: 'Traditional French Melody (1761)',
    license: 'public_domain',
    licenseNote: 'Public domain traditional melody.',
  },
  {
    id: 'tab_blues_scale_drill',
    collection: 'follow_along',
    sourceAttribution: 'HarpStudio Curriculum',
    license: 'original_exercise',
    licenseNote: 'Original HarpStudio 2nd-position blues scale drill.',
  },
  {
    id: 'tab_farewell_song',
    collection: 'follow_along',
    sourceAttribution: 'John Pond Ordway / 李叔同填词 (1868/1915)',
    license: 'public_domain',
    licenseNote: 'Public domain melody (Dreaming of Home and Mother).',
  },
  {
    id: 'tab_jasmine_flower',
    collection: 'follow_along',
    sourceAttribution: 'Chinese Traditional Folk Song',
    license: 'traditional_folk',
    licenseNote: 'Traditional Chinese folk melody (茉莉花), public heritage.',
  },
  {
    id: 'tab_canon_theme',
    collection: 'follow_along',
    sourceAttribution: 'Johann Pachelbel (c. 1680)',
    license: 'public_domain',
    licenseNote: 'Public domain Baroque theme adapted for harmonica.',
  },

  // CHROMATIC_GRADED_SONGS (30)
  {
    id: 'chr_song_ode_to_joy',
    collection: 'chromatic_library',
    sourceAttribution: 'Ludwig van Beethoven (1824)',
    license: 'public_domain',
    licenseNote: 'Public domain classical theme.',
  },
  {
    id: 'chr_song_twinkle_var',
    collection: 'chromatic_library',
    sourceAttribution: 'Traditional / HarpStudio Variation',
    license: 'public_domain',
    licenseNote: 'Public domain theme with original rhythmic variation.',
  },
  {
    id: 'chr_song_farewell',
    collection: 'chromatic_library',
    sourceAttribution: 'John Pond Ordway (1868)',
    license: 'public_domain',
    licenseNote: 'Public domain melody.',
  },
  {
    id: 'chr_song_red_river_valley',
    collection: 'chromatic_library',
    sourceAttribution: 'North American Traditional Folk',
    license: 'traditional_folk',
    licenseNote: 'Traditional folk melody in public domain.',
  },
  {
    id: 'chr_song_auld_lang_syne',
    collection: 'chromatic_library',
    sourceAttribution: 'Scottish Traditional / Robert Burns (1788)',
    license: 'traditional_folk',
    licenseNote: 'Traditional Scottish folk melody in public domain.',
  },
  {
    id: 'chr_song_brahms_lullaby',
    collection: 'chromatic_library',
    sourceAttribution: 'Johannes Brahms (1868)',
    license: 'public_domain',
    licenseNote: 'Public domain Wiegenlied Op. 49 No. 4.',
  },
  {
    id: 'chr_song_old_folks_at_home',
    collection: 'chromatic_library',
    sourceAttribution: 'Stephen Foster (1851)',
    license: 'public_domain',
    licenseNote: 'Public domain American song.',
  },
  {
    id: 'chr_song_shenandoah',
    collection: 'chromatic_library',
    sourceAttribution: 'American Traditional Folk',
    license: 'traditional_folk',
    licenseNote: 'Traditional folk melody in public domain.',
  },
  {
    id: 'chr_song_home_on_the_range',
    collection: 'chromatic_library',
    sourceAttribution: 'Daniel E. Kelley / Brewster M. Higley (1873)',
    license: 'public_domain',
    licenseNote: 'Public domain American western folk song.',
  },
  {
    id: 'chr_song_when_the_saints',
    collection: 'chromatic_library',
    sourceAttribution: 'American Traditional Spiritual',
    license: 'traditional_folk',
    licenseNote: 'Traditional spiritual in public domain.',
  },
  {
    id: 'chr_song_oh_susanna',
    collection: 'chromatic_library',
    sourceAttribution: 'Stephen Foster (1848)',
    license: 'public_domain',
    licenseNote: 'Public domain melody.',
  },
  {
    id: 'chr_song_edelweiss_folk',
    collection: 'chromatic_library',
    sourceAttribution: 'HarpStudio Original 3/4 Waltz Etude',
    license: 'original_exercise',
    licenseNote: 'Original 3/4 Alpine waltz-style chromatic etude.',
  },
  {
    id: 'chr_song_greensleeves',
    collection: 'chromatic_library',
    sourceAttribution: 'English Traditional Folk (16th century)',
    license: 'traditional_folk',
    licenseNote: 'Traditional English folk tune in public domain.',
  },
  {
    id: 'chr_song_amazing_grace',
    collection: 'chromatic_library',
    sourceAttribution: 'Traditional Hymn Melody (New Britain, 1835)',
    license: 'public_domain',
    licenseNote: 'Public domain traditional hymn melody.',
  },
  {
    id: 'chr_song_beautiful_dreamer',
    collection: 'chromatic_library',
    sourceAttribution: 'Stephen Foster (1864)',
    license: 'public_domain',
    licenseNote: 'Public domain melody.',
  },
  {
    id: 'chr_song_scarborough_fair',
    collection: 'chromatic_library',
    sourceAttribution: 'English Traditional Ballad',
    license: 'traditional_folk',
    licenseNote: 'Traditional English Dorian ballad in public domain.',
  },
  {
    id: 'chr_song_jasmine_chromatic',
    collection: 'chromatic_library',
    sourceAttribution: 'Chinese Traditional Folk Song',
    license: 'traditional_folk',
    licenseNote: 'Traditional Chinese folk melody adapted for chromatic harmonica.',
  },
  {
    id: 'chr_song_danny_boy',
    collection: 'chromatic_library',
    sourceAttribution: 'Irish Traditional (Londonderry Air)',
    license: 'traditional_folk',
    licenseNote: 'Traditional Irish melody in public domain.',
  },
  {
    id: 'chr_song_minuet_g',
    collection: 'chromatic_library',
    sourceAttribution: 'Christian Petzold / J.S. Bach Notebook (1725)',
    license: 'public_domain',
    licenseNote: 'Public domain Baroque minuet.',
  },
  {
    id: 'chr_song_swan_saint_saens',
    collection: 'chromatic_library',
    sourceAttribution: 'Camille Saint-Saëns (1886)',
    license: 'public_domain',
    licenseNote: 'Public domain theme from Carnival of the Animals.',
  },
  {
    id: 'chr_song_la_vie_folk',
    collection: 'chromatic_library',
    sourceAttribution: 'HarpStudio Original French Waltz Etude',
    license: 'original_exercise',
    licenseNote: 'Original chromatic slide-practice waltz etude.',
  },
  {
    id: 'chr_song_house_rising_sun',
    collection: 'chromatic_library',
    sourceAttribution: 'Traditional Folk Ballad',
    license: 'traditional_folk',
    licenseNote: 'Traditional 6/8 minor folk progression in public domain.',
  },
  {
    id: 'chr_song_blue_bossa_theme',
    collection: 'chromatic_library',
    sourceAttribution: 'HarpStudio Original Bossa Etude',
    license: 'original_exercise',
    licenseNote: 'Original minor bossa syncopation study.',
  },
  {
    id: 'chr_song_el_condor_pasa',
    collection: 'chromatic_library',
    sourceAttribution: 'Daniel Alomía Robles (1913)',
    license: 'public_domain',
    licenseNote: 'Public domain Andean folk melody (composed 1913).',
  },
  {
    id: 'chr_song_canon_variation',
    collection: 'chromatic_library',
    sourceAttribution: 'Johann Pachelbel / HarpStudio Variation',
    license: 'public_domain',
    licenseNote: 'Public domain theme with high-register chromatic variation.',
  },
  {
    id: 'chr_song_fur_elise',
    collection: 'chromatic_library',
    sourceAttribution: 'Ludwig van Beethoven (1810)',
    license: 'public_domain',
    licenseNote: 'Public domain Bagatelle No. 25.',
  },
  {
    id: 'chr_song_blue_danube',
    collection: 'chromatic_library',
    sourceAttribution: 'Johann Strauss II (1866)',
    license: 'public_domain',
    licenseNote: 'Public domain waltz Op. 314.',
  },
  {
    id: 'chr_song_autumn_ii_v_i',
    collection: 'chromatic_library',
    sourceAttribution: 'HarpStudio Original Jazz ii-V-I Etude',
    license: 'original_exercise',
    licenseNote: 'Original jazz ii-V-I chromatic guide-tone etude.',
  },
  {
    id: 'chr_song_minor_blues_theme',
    collection: 'chromatic_library',
    sourceAttribution: 'HarpStudio Original Minor Blues Etude',
    license: 'original_exercise',
    licenseNote: 'Original minor blues phrasing study.',
  },
  {
    id: 'chr_song_turkish_march',
    collection: 'chromatic_library',
    sourceAttribution: 'Wolfgang Amadeus Mozart (1783)',
    license: 'public_domain',
    licenseNote: 'Public domain Rondo Alla Turca K. 331.',
  },
  {
    id: 'chr_song_flight_bumblebee_etude',
    collection: 'chromatic_library',
    sourceAttribution: 'Nikolai Rimsky-Korsakov / HarpStudio Etude (1899)',
    license: 'public_domain',
    licenseNote: 'Public domain chromatic scalar motif etude.',
  },
  {
    id: 'chr_song_take_five_groove',
    collection: 'chromatic_library',
    sourceAttribution: 'HarpStudio Original 5/4 Odd-Meter Etude',
    license: 'original_exercise',
    licenseNote: 'Original 5/4 odd-meter jazz groove exercise.',
  },
  {
    id: 'chr_song_dvorak_humoresque',
    collection: 'chromatic_library',
    sourceAttribution: 'Antonín Dvořák (1894)',
    license: 'public_domain',
    licenseNote: 'Public domain Humoresque Op. 101 No. 7.',
  },
  {
    id: 'chr_song_chopin_nocturne_etude',
    collection: 'chromatic_library',
    sourceAttribution: 'Frédéric Chopin Inspired / HarpStudio Etude',
    license: 'original_exercise',
    licenseNote: 'Original wide-octave lyrical chromatic study.',
  },
  {
    id: 'chr_song_funk_chromatic_riff',
    collection: 'chromatic_library',
    sourceAttribution: 'HarpStudio Original Funk Riff Etude',
    license: 'original_exercise',
    licenseNote: 'Original 16th-note funk chromatic articulation drill.',
  },
  {
    id: 'chr_song_giant_steps_etude',
    collection: 'chromatic_library',
    sourceAttribution: 'HarpStudio Original Coltrane-Changes Etude',
    license: 'original_exercise',
    licenseNote: 'Original major-third modulation chromatic study.',
  },

  // BLUES_CROSS_HARP_SONGS (6)
  {
    id: 'blues_ch_01_root_groove',
    collection: 'blues_course',
    sourceAttribution: 'HarpStudio Blues Course',
    license: 'original_exercise',
    licenseNote: 'Original 2nd-position Cross Harp lesson 1.',
  },
  {
    id: 'blues_ch_02_4draw_bend',
    collection: 'blues_course',
    sourceAttribution: 'HarpStudio Blues Course',
    license: 'original_exercise',
    licenseNote: 'Original 2nd-position Cross Harp lesson 2.',
  },
  {
    id: 'blues_ch_03_3draw_bend',
    collection: 'blues_course',
    sourceAttribution: 'HarpStudio Blues Course',
    license: 'original_exercise',
    licenseNote: 'Original 2nd-position Cross Harp lesson 3.',
  },
  {
    id: 'blues_ch_04_vibrato_trill',
    collection: 'blues_course',
    sourceAttribution: 'HarpStudio Blues Course',
    license: 'original_exercise',
    licenseNote: 'Original 2nd-position Cross Harp lesson 4.',
  },
  {
    id: 'blues_ch_05_chicago_riff',
    collection: 'blues_course',
    sourceAttribution: 'HarpStudio Blues Course',
    license: 'original_exercise',
    licenseNote: 'Original 2nd-position Cross Harp lesson 5.',
  },
  {
    id: 'blues_ch_06_12bar_showcase',
    collection: 'blues_course',
    sourceAttribution: 'HarpStudio Blues Course',
    license: 'original_exercise',
    licenseNote: 'Original 2nd-position Cross Harp lesson 6.',
  },
];

const VALID_KEY_SET = new Set<string>(HARMONICA_KEYS.map((k) => k.key));

/**
 * 审计全部内置曲目的授权记录与基础元数据完整性。
 */
export function auditBuiltInSongCatalog(): SongCatalogAuditReport {
  const registryById = new Map<string, SongLicenseAuditEntry>();
  const issues: SongCatalogAuditIssue[] = [];

  for (const entry of BUILTIN_SONG_LICENSE_REGISTRY) {
    if (registryById.has(entry.id)) {
      issues.push({
        songId: entry.id,
        collection: entry.collection,
        reason: 'Duplicate license registry entry id',
      });
    }
    registryById.set(entry.id, entry);
  }

  const allSongs: Array<{
    id: string;
    collection: BuiltInSongCollection;
    bpm: number;
    key?: HarmonicaKey;
    notation: string;
    harmonicaType: 'diatonic10' | 'chromatic12';
  }> = [
    ...(BUILTIN_FOLLOW_ALONG_PLUGIN.tabs ?? []).map((s) => ({
      id: s.id,
      collection: 'follow_along' as const,
      bpm: s.bpm,
      key: s.key,
      notation: s.notation,
      harmonicaType: 'diatonic10' as const,
    })),
    ...CHROMATIC_GRADED_SONGS.map((s) => ({
      id: s.id,
      collection: 'chromatic_library' as const,
      bpm: s.bpm,
      key: s.key,
      notation: s.notation,
      harmonicaType: 'chromatic12' as const,
    })),
    ...BLUES_CROSS_HARP_SONGS.map((s) => ({
      id: s.id,
      collection: 'blues_course' as const,
      bpm: s.bpm,
      key: s.key,
      notation: s.notation,
      harmonicaType: 'diatonic10' as const,
    })),
  ];

  const seenIds = new Set<string>();
  const byLicense: Record<SongLicenseCategory, number> = {
    public_domain: 0,
    traditional_folk: 0,
    original_exercise: 0,
  };
  let auditedSongs = 0;

  for (const song of allSongs) {
    if (seenIds.has(song.id)) {
      issues.push({
        songId: song.id,
        collection: song.collection,
        reason: 'Duplicate built-in song id across catalog',
      });
    }
    seenIds.add(song.id);

    const lic = registryById.get(song.id);
    if (!lic || !lic.sourceAttribution.trim() || !lic.licenseNote.trim()) {
      issues.push({
        songId: song.id,
        collection: song.collection,
        reason: 'Missing license audit record or source attribution',
      });
    } else {
      auditedSongs++;
      byLicense[lic.license]++;
    }

    if (!Number.isFinite(song.bpm) || song.bpm < 40 || song.bpm > 240) {
      issues.push({
        songId: song.id,
        collection: song.collection,
        reason: `Out-of-range BPM: ${song.bpm}`,
      });
    }

    if (song.key && !VALID_KEY_SET.has(song.key)) {
      issues.push({
        songId: song.id,
        collection: song.collection,
        reason: `Invalid harmonica key: ${song.key}`,
      });
    }

    const parsed = parseJianpuTab(song.notation, song.harmonicaType, song.key ?? 'C');
    const playableNotes = parsed.filter((n) => !n.isRest);
    if (playableNotes.length === 0) {
      issues.push({
        songId: song.id,
        collection: song.collection,
        reason: 'Notation produced zero playable notes',
      });
    }
  }

  return {
    totalSongs: allSongs.length,
    auditedSongs,
    byLicense,
    issues,
  };
}
