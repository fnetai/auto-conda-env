import semver from "semver";

/**
 * Converts a SemVer-compatible version string to a pip-compatible version string.
 *
 * @param {string} version - The SemVer version string to convert.
 * @returns {string} - The pip-compatible version string.
 */
export default function semverToPip(version) {
  if (!version || typeof version !== "string" || version.trim() === "") {
    return ""; // Return empty string for undefined, null, or empty input
  }

  version = version.trim();

  // Handle exact versions (e.g., "1.2.3")
  if (semver.valid(version)) {
    return `==${version}`;
  }

  // Handle valid ranges (e.g., "^1.2.3", "~1.2.3")
  if (semver.validRange(version)) {
    const range = semver.validRange(version);

    return range
      .split("||") // Handle "OR" conditions
      .map((part) =>
        part
          .trim()
          .split(" ") // Handle multiple constraints in a single range
          .map((constraint) => {
            if (constraint.startsWith("~")) {
              const base = semver.minVersion(constraint).version;
              const nextMinor = `${base.split(".")[0]}.${parseInt(base.split(".")[1]) + 1}.0`;
              return `>=${base},<${nextMinor}`;
            } else if (constraint.startsWith("^")) {
              const base = semver.minVersion(constraint).version;
              const nextMajor = `${parseInt(base.split(".")[0]) + 1}.0.0`;
              return `>=${base},<${nextMajor}`;
            } else if (constraint === "*") {
              return ""; // No version constraint for "*"
            } else if (semver.valid(constraint)) {
              return `==${constraint}`;
            }
            return constraint; // Keep other constraints as-is
          })
          .filter((c) => c) // Remove empty constraints
          .join(",") // Join multiple constraints with a comma
      )
      .join(" || "); // Join "OR" conditions
  }

  throw new Error(`Invalid SemVer version: ${version}`);
}
