import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import semver from "semver";
import fnetShellFlow from "@fnet/shell-flow";

const baseDir = join(homedir(), ".auto_conda_envs");

/**
 * Manages Conda environments dynamically. Reuses existing environments if the requested packages match.
 *
 * @param {Object} args - Input arguments for environment creation.
 * @param {string} args.pythonVersion - The desired Python version (e.g., "3.9").
 * @param {Array} args.packages - List of packages with names, versions, and channels.
 * @param {string} [args.defaultChannel="conda-forge"] - Default channel for packages if not specified.
 * @param {boolean} [args.strictChannelMatch=false] - Whether to enforce strict channel matching.
 * @returns {Promise<Object>} - Object containing environment details and utility functions.
 */
export default async (args) => {
  const { pythonVersion, packages, defaultChannel = "conda-forge", strictChannelMatch = false } = args;

  if (!pythonVersion || !Array.isArray(packages)) {
    throw new Error("Invalid arguments: 'pythonVersion' and 'packages' are required.");
  }

  const requestedPackages = packages.map((pkg) => ({
    name: pkg.name,
    version: pkg.version ? semver.validRange(pkg.version) || "*" : "*",
    channel: pkg.channel || defaultChannel,
  }));

  const pythonVersionDir = join(baseDir, `python-${pythonVersion}`);

  if (existsSync(pythonVersionDir)) {
    const envDirs = readdirSync(pythonVersionDir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory())
      .map((dirent) => join(pythonVersionDir, dirent.name));

    for (const envDir of envDirs) {
      const metadataPath = join(envDir, "metadata.json");

      let metadata;
      try {
        if (!existsSync(metadataPath)) {
          console.log(`Removing failed environment at ${envDir}`);
          rmSync(envDir, { recursive: true, force: true });
          continue;
        }

        metadata = JSON.parse(readFileSync(metadataPath, "utf-8"));
      } catch (error) {
        console.log(`Failed to read metadata for environment at ${envDir}: ${error.message}`);
        console.log(`Removing corrupted environment at ${envDir}`);
        rmSync(envDir, { recursive: true, force: true });
        continue;
      }

      const { installedPackages: envPackages } = metadata;

      const isSubset = requestedPackages.every((reqPkg) => {
        const matchingPkg = envPackages.find((pkg) => {
          const channelMatches = strictChannelMatch ? pkg.channel === reqPkg.channel : true;
          return (
            pkg.name === reqPkg.name &&
            channelMatches &&
            semver.satisfies(pkg.version, reqPkg.version)
          );
        });
        return Boolean(matchingPkg);
      });

      if (isSubset) {
        console.log(`Using existing environment at ${envDir}`);
        return environment({ envDir });
      }
    }
  }

  const envHash = createHash("sha256")
    .update(
      pythonVersion +
      requestedPackages
        .map((pkg) => `${pkg.name}@${pkg.version || "*"}@${pkg.channel}`)
        .sort()
        .join(",")
    )
    .digest("hex")
    .substring(0, 12);

  const envDir = join(pythonVersionDir, envHash);

  if (!existsSync(baseDir)) {
    mkdirSync(baseDir, { recursive: true });
  }
  mkdirSync(envDir, { recursive: true });

  const packageList = requestedPackages
    .map((pkg) => `${pkg.name}${pkg.version !== "*" ? `=${pkg.version.replace(/,/g, " ")}` : ""}`)
    .join(" ");

  const channels = [...new Set(requestedPackages.map((pkg) => pkg.channel || defaultChannel))];
  const channelOptions = channels.map((channel) => `-c ${channel}`).join(" ");

  console.log(`Creating new environment at ${envDir}...`);
  const condaCreateCmd = `conda create -y -p ${envDir} ${channelOptions} python=${pythonVersion} ${packageList}`;

  try {
    // await runCommand(condaCreateCmd);
    await fnetShellFlow({ commands: [condaCreateCmd] });

    const metadata = {
      createdAt: new Date().toISOString(),
      pythonVersion,
      requestedPackages,
      defaultChannel,
      envHash,
      installedPackages: await getInstalledPackages(envDir),
    };
    writeFileSync(join(envDir, "metadata.json"), JSON.stringify(metadata, null, 2), "utf-8");

    return environment({ envDir });
  } catch (error) {
    console.error(`Failed to create the environment: ${error.message}`);
    rmSync(envDir, { recursive: true, force: true });
    throw new Error(`Failed to create the environment: ${error.message}`);
  }
};

async function runCommand(command, options = {}) {
  return new Promise((resolve, reject) => {
    const process = spawn(command, { ...options, shell: true });

    let stdout = "";
    let stderr = "";

    process.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    process.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    process.on("close", (code) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(stderr.trim()));
      }
    });
  });
}

async function getInstalledPackages(envDir) {
  const condaListCmd = `conda list -p ${envDir} --json`;

  return new Promise((resolve, reject) => {
    const [cmd, ...args] = condaListCmd.split(" ");
    const process = spawn(cmd, args, { shell: true, stdio: "pipe" });

    let stdout = "";
    process.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    process.on("close", (code) => {
      if (code === 0) {
        try {
          const packages = JSON.parse(stdout);
          resolve(
            packages.map((pkg) => ({
              name: pkg.name,
              version: pkg.version,
              channel: pkg.channel || "unknown",
            }))
          );
        } catch (error) {
          reject(new Error("Failed to parse package list."));
        }
      } else {
        reject(new Error(`Command failed with exit code ${code}`));
      }
    });
  });
}

function environment({ envDir }) {
  return {
    envDir,
    pythonBin: join(envDir, "bin", "python"),
    pipBin: join(envDir, "bin", "pip"),
    runFile: async (filePath, options = {}) => {
      const pythonCmd = join(envDir, "bin", "python");
      const cmd = `${pythonCmd} ${filePath}`;
      return runCommand(cmd, options);
    },
    runCode: async (code, options = {}) => {
      const pythonCmd = join(envDir, "bin", "python");
      const tempScriptPath = join("/tmp", `temp_script_${Date.now()}.py`);
      writeFileSync(tempScriptPath, code, "utf-8");
      try {
        const cmd = `${pythonCmd} ${tempScriptPath}`;
        return await runCommand(cmd, options);
      } finally {
        rmSync(tempScriptPath, { force: true });
      }
    },
  };
}