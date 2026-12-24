<script>
  import { untrack } from 'svelte';
  import Parter from './ParterB2.svelte';
  import Etaj1 from './Etaj1B2.svelte';
  import Etaj2 from './Etaj2B2.svelte';
  import Etaj3 from './Etaj3B2.svelte';
  import Floor from './Floor.svelte';

  const { units = [] } = $props();

  const ROOM_TYPE_TO_SANITY_VALUE = {
    studio: '1',
    '1.5 camere': '1.5',
    '2 camere': '2',
    '2.5 camere': '2.5',
    '3 camere': '3',
    '4 camere': '4',
  };

  const floors = [
    { name: 'Parter', component: Parter, id: 'parter' },
    { name: 'Etajul 1', component: Etaj1, id: 'etaj1' },
    { name: 'Etajul 2', component: Etaj2, id: 'etaj2' },
    { name: 'Etajul 3', component: Etaj3, id: 'etaj3' },
  ];

  const roomOptions = Object.keys(ROOM_TYPE_TO_SANITY_VALUE);

  // Default values
  let selectedIdx = $state(0);
  let selectedRooms = $state([]);
  let displayableUnits = $state([]);

  // Load saved state when component initializes
  $effect(() => {
    loadSavedState();
  });

  // Update displayableUnits when selection changes
  $effect(() => {
    updateDisplayableUnits();
  });

  function loadSavedState() {
    if (typeof window === 'undefined') return;

    try {
      const url = new URL(window.location);

      const floorParam = url.searchParams.get('floor');
      const roomsParam = url.searchParams.get('rooms');
      let validRooms = roomsParam
        ? roomsParam.split(',').filter((room) => roomOptions.includes(room))
        : [];

      if (floorParam) {
        const floorIndex = floors.findIndex((f) => f.id === floorParam);
        if (floorIndex >= 0) selectedIdx = floorIndex;
      } else if (validRooms.length > 0) {
        // Linked by apartment type only (the homepage showcase): open the first floor
        // with an unsold unit of that type, or drop the filter if the building has none.
        const types = validRooms.map((room) => ROOM_TYPE_TO_SANITY_VALUE[room]);
        const floorIndex = floors.findIndex((f) =>
          units.some((unit) => unit.floor === f.name && !unit.sold && types.includes(unit.type)),
        );
        selectedIdx = Math.max(floorIndex, 0);
        if (floorIndex < 0) validRooms = [];
        // Write the outcome back to the URL; untracked so this effect does not
        // re-run on every later floor or filter change.
        selectedRooms = validRooms;
        untrack(saveState);
      } else {
        // Fall back to localStorage
        const savedFloor = localStorage.getItem('selectedFloor');
        if (savedFloor) {
          const floorIndex = floors.findIndex((f) => f.id === savedFloor);
          if (floorIndex >= 0) selectedIdx = floorIndex;
        }
      }

      if (roomsParam) {
        if (validRooms.length > 0) selectedRooms = validRooms;
      }
      // Only load from localStorage if there are URL parameters present
      // This prevents loading old filters when visiting /apartamente directly
      else if (url.searchParams.toString()) {
        const savedRooms = localStorage.getItem('selectedRooms');
        if (savedRooms) {
          try {
            const parsedRooms = JSON.parse(savedRooms);
            if (Array.isArray(parsedRooms)) selectedRooms = parsedRooms;
          } catch (e) {
            console.error('Error parsing saved rooms:', e);
          }
        }
      }
    } catch (error) {
      console.error('Error loading saved apartment filters:', error);
    }
  }

  function updateDisplayableUnits() {
    const selectedFloorName = floors[selectedIdx].name;
    const selectedSanityTypes = selectedRooms
      .map((roomName) => ROOM_TYPE_TO_SANITY_VALUE[roomName])
      .filter(Boolean);

    const currentFloorUnits = units.filter((unit) => unit.floor === selectedFloorName);

    displayableUnits = currentFloorUnits.filter((unit) => {
      if (selectedSanityTypes.length === 0) return true;
      return selectedSanityTypes.includes(unit.type);
    });
  }

  function saveState() {
    if (typeof window === 'undefined') return;

    try {
      localStorage.setItem('selectedFloor', floors[selectedIdx].id);
      localStorage.setItem('selectedRooms', JSON.stringify(selectedRooms));

      const url = new URL(window.location);
      url.searchParams.set('floor', floors[selectedIdx].id);

      if (selectedRooms.length > 0) {
        url.searchParams.set('rooms', selectedRooms.join(','));
      } else {
        url.searchParams.delete('rooms');
      }

      window.history.replaceState({}, '', url);
    } catch (error) {
      console.error('Error saving apartment filters:', error);
    }
  }

  function toggleRoom(room) {
    if (selectedRooms.includes(room)) {
      selectedRooms = selectedRooms.filter((r) => r !== room);
    } else {
      selectedRooms = [...selectedRooms, room];
    }
    saveState();
  }

  function handleApartmentClick(apartmentId) {
    if (apartmentId) {
      window.location.href = `/apartamente/${apartmentId}/`;
    }
  }

  function selectFloor(idx) {
    selectedIdx = idx;
    saveState();
  }
</script>

<div class="flex flex-wrap justify-center gap-2 mb-6">
  {#each roomOptions as room}
    <button
      type="button"
      class="min-w-28 font-heading font-light text-base uppercase px-2 md:mx-2 md:px-3 py-1 cursor-pointer border-b-2 border-transparent hover:text-[var(--color-bg-secondary)] hover:border-bg-secondary transition-all
        {selectedRooms.includes(room) ? 'btn-primary' : ''}"
      aria-pressed={selectedRooms.includes(room)}
      onclick={() => toggleRoom(room)}
    >
      {room}
    </button>
  {/each}
</div>

<p
  class="mx-auto mb-6 flex max-w-2xl items-start justify-center gap-3 px-4 text-base leading-snug"
>
  <span aria-hidden="true" class="mt-1 inline-block h-4 w-4 shrink-0 rounded-sm bg-main-btn opacity-80"></span>
  <span>
    Apasă pe un apartament portocaliu, marcat
    <span class="font-heading font-semibold tracking-wide">DISPONIBIL</span>, pentru a vedea planul,
    suprafețele și prețul.
  </span>
</p>

<div class="grid grid-cols-1 md:grid-cols-5 gap-4">
  <div class="md:col-span-3 p-3 md:p-6 md:max-w-150 lg:ml-20">
    <Floor
      units={units
        .filter((unit) => unit.floor === floors[selectedIdx].name)
        .map((unit) => ({
          id: unit.uniqueId,
          sold: unit.sold,
          shouldHighlight: displayableUnits.some((du) => du.uniqueId === unit.uniqueId),
        }))}
      FloorPlan={floors[selectedIdx].component}
      floorName={floors[selectedIdx].name}
      onApartmentClick={handleApartmentClick}
    />
  </div>
  <div class="md:col-span-2 md:flex flex-col">
    {#each floors as floor, idx}
      <div class="mb-4">
        <button
          type="button"
          class="w-full px-3 py-4 font-medium text-left rounded-tr-2xl transition-all flex items-center justify-between {selectedIdx ===
          idx
            ? 'bg-main-btn text-white'
            : 'bg-tab-secondary'}"
          onclick={() => selectFloor(idx)}
        >
          <span class="font-heading text-2xl font-light">{floor.name}</span>
          <span class="font-heading text-lg font-light"
            >{units.filter((unit) => unit.floor === floor.name && !unit.sold).length} apartamente disponibile</span
          >
        </button>
      </div>
    {/each}
  </div>
</div>
