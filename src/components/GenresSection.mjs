import { ref, computed } from "../deps/vue.mjs";
import { css } from "../deps/goober.mjs";
import ArtistCard from "./ArtistCard.mjs";
import { groupGigsByHour, festivalDayOf } from "../services/filtering.mjs";
import { DAY_ORDER } from "../services/festival.mjs";
import { formatHourLabel } from "../utilities/format.mjs";

const DAY_LABELS = {
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
};

const sectionCls = css`
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  min-height: 0;

  .genre-picker {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--tint);
    border-bottom: 2px solid var(--rule);
    padding: 0.6rem 1rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .genre-chip {
    font-family: 'Space Mono', monospace;
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    background: var(--paper);
    border: 1.5px solid var(--rule);
    box-shadow: 2px 2px 0 var(--rule);
    padding: 0.3rem 0.55rem;
    color: var(--ink);
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.35rem;

    &:hover { background: var(--hot); color: var(--paper); border-color: var(--hot); }

    &.active {
      background: var(--hot);
      color: var(--paper);
      border-color: var(--hot);
    }

    .chip-count {
      font-size: 0.58rem;
      opacity: 0.8;
    }
  }

  .timetable {
    flex: 1;
    padding: 1rem 1rem calc(2rem + env(safe-area-inset-bottom, 0px));
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .prompt {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 2rem;
    text-align: center;
    font-family: 'Space Mono', monospace;
    font-size: 0.7rem;
    color: var(--muted);
    strong { color: var(--ink); display: block; margin-bottom: 0.25rem; font-size: 0.8rem; }
  }

  .day-block {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .day-label {
    font-family: 'Bowlby One', sans-serif;
    font-size: 1.1rem;
    color: var(--ink);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    line-height: 1;
    padding-bottom: 0.3rem;
    border-bottom: 3px solid var(--ink);
  }

  .hour-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .hour-label {
    font-family: 'Bowlby One', sans-serif;
    font-size: 1.4rem;
    color: var(--ink);
    line-height: 1;
    padding-bottom: 0.25rem;
    border-bottom: 3px solid var(--hot);
    display: flex;
    align-items: baseline;
    gap: 0.5rem;

    .now-badge {
      font-family: 'Space Mono', monospace;
      font-size: 0.6rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--paper);
      background: var(--hot);
      padding: 0.15rem 0.4rem;
    }
  }

  .cards {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
`;

export default {
  name: "GenresSection",
  components: { ArtistCard },
  props: {
    artists: { type: Array, required: true },
    genreOptions: { type: Array, default: () => [] },
    nowMs: { type: Number, required: true },
    shortlistSet: { type: Object, required: true },
  },
  emits: ["open-artist"],
  setup(props) {
    const selectedGenre = ref("");

    // All genres actually present in the dataset, with a count and pretty label.
    const genres = computed(() => {
      const labels = new Map(props.genreOptions.map((o) => [o.val, o.txt]));
      const counts = new Map();
      for (const artist of props.artists) {
        for (const g of artist.genres || []) {
          counts.set(g, (counts.get(g) || 0) + 1);
        }
      }
      return [...counts.entries()]
        .map(([val, count]) => ({
          val,
          txt: labels.get(val) || val.replace(/\b\w/g, (c) => c.toUpperCase()),
          count,
        }))
        .sort((a, b) => a.txt.localeCompare(b.txt, "en", { sensitivity: "base" }));
    });

    const genreArtists = computed(() => {
      if (!selectedGenre.value) return [];
      return props.artists.filter((a) => (a.genres || []).includes(selectedGenre.value));
    });

    // Full timetable for the selected genre: every festival day, grouped by hour.
    const dayBlocks = computed(() => {
      if (!selectedGenre.value) return [];
      return DAY_ORDER
        .map((day) => {
          const withGigs = genreArtists.value
            .map((a) => ({ artist: a, gigs: a.gigs.filter((g) => festivalDayOf(g) === day) }))
            .filter(({ gigs }) => gigs.length > 0);
          return { day, label: DAY_LABELS[day] || day, hourGroups: groupGigsByHour(withGigs) };
        })
        .filter(({ hourGroups }) => hourGroups.length > 0);
    });

    function select(val) {
      selectedGenre.value = val;
    }

    function isNowHour(ms) {
      return props.nowMs >= ms && props.nowMs < ms + 60 * 60_000;
    }

    return { selectedGenre, genres, genreArtists, dayBlocks, select, isNowHour, formatHourLabel };
  },
  template: `
    <div :class="$options.sectionCls">
      <div v-if="!genres.length" class="prompt">
        <div><strong>No genres available</strong>Line-up data has no genre information yet.</div>
      </div>
      <template v-else>
        <div class="genre-picker" role="tablist" aria-label="Genre">
          <button
            v-for="g in genres"
            :key="g.val"
            role="tab"
            :aria-selected="selectedGenre === g.val"
            :class="['genre-chip', { active: selectedGenre === g.val }]"
            @click="select(g.val)"
          >
            {{ g.txt }}<span class="chip-count">{{ g.count }}</span>
          </button>
        </div>

        <div v-if="!selectedGenre" class="prompt">
          <div><strong>Pick a genre</strong>Choose a genre above to see a full timetable of every artist playing it.</div>
        </div>

        <div v-else-if="!dayBlocks.length" class="prompt">
          <div><strong>No scheduled sets</strong>No gig times are available for {{ selectedGenre }} artists.</div>
        </div>

        <div v-else class="timetable">
          <div v-for="block in dayBlocks" :key="block.day" class="day-block">
            <div class="day-label">{{ block.label }}</div>
            <div v-for="group in block.hourGroups" :key="group.ms" class="hour-group">
              <div class="hour-label">
                {{ formatHourLabel(group.ms) }}
                <span v-if="isNowHour(group.ms)" class="now-badge">now</span>
              </div>
              <div class="cards">
                <ArtistCard
                  v-for="{ artist, gig } in group.entries"
                  :key="artist.slug + gig.start"
                  :artist="artist"
                  :visible-gigs="[gig]"
                  :shortlisted="shortlistSet.has(artist.slug)"
                  :now-ms="nowMs"
                  @open="$emit('open-artist', $event)"
                />
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  `,
  sectionCls,
};
