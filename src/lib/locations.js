// src/lib/locations.js
// Location filters, like "Select involved location(s)" + "Exclusively" in the old app.
// An item with no locations applies to all locations.

/**
 * filter: { mode: "location" | "businessUnit" | "geoZone" | "project", id, exclusively }
 * Resolves to a set of location ids and checks whether an item's locations match.
 */
export function locationIdsFor(filter, structure) {
  if (!filter?.id) return null;
  const { locations, projects, geoZones } = structure;
  switch (filter.mode) {
    case "businessUnit":
      return new Set(locations.filter((l) => l.businessUnit === filter.id).map((l) => l.id));
    case "geoZone": {
      const countries = new Set(geoZones.find((g) => g.id === filter.id)?.countries ?? []);
      return new Set(locations.filter((l) => countries.has(l.country)).map((l) => l.id));
    }
    case "project":
      return new Set(projects.find((p) => p.id === filter.id)?.locations ?? []);
    default:
      return new Set([filter.id]);
  }
}

export function matchesLocations(itemLocations, wanted, exclusively) {
  if (!wanted) return true;
  const mine = itemLocations ?? [];
  if (exclusively) return mine.length > 0 && mine.every((id) => wanted.has(id));
  if (mine.length === 0) return true; // applies to all locations
  return mine.some((id) => wanted.has(id));
}

export function locationNames(ids, structure) {
  if (!ids?.length) return "All locations";
  return ids.map((id) => structure.locations.find((l) => l.id === id)?.name ?? "Unknown").join(", ");
}
