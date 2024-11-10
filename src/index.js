import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import semver from "semver";

const baseDir = join(homedir(), ".auto_conda_envs");

export default async (args) => {
  const { pythonVersion, packages, defaultChannel = "conda-forge" } = args;

  if (!pythonVersion || !Array.isArray(packages)) {
    throw new Error("Invalid arguments: 'pythonVersion' and 'packages' are required.");
  }

  const requestedPackages = packages.map((pkg) => ({
    name: pkg.name,
    version: pkg.version ? semver.validRange(pkg.version) || "*" : "*",
    channel: pkg.channel || defaultChannel,
  }));

  if (existsSync(baseDir)) {
    const pythonVersionDir = join(baseDir, `python-${pythonVersion}`);
    if (existsSync(pythonVersionDir)) {
      const envDirs = readdirSync(pythonVersionDir, { withFileTypes: true })
        .filter((dirent) => dirent.isDirectory())
        .map((dirent) => join(pythonVersionDir, dirent.name));

      for (const envDir of envDirs) {
        const metadataPath = join(envDir, "metadata.json");
        if (existsSync(metadataPath)) {
          const metadata = JSON.parse(readFileSync(metadataPath, "utf-8"));
          const { pythonVersion: envPythonVersion, packages: envPackages } = metadata;

          // Sadece kullanıcı tarafından talep edilen paketleri kontrol et
          const isSubset = requestedPackages.every((reqPkg) => {
            const matchingPkg = envPackages.find(
              (pkg) =>
                pkg.name === reqPkg.name &&
                // pkg.channel === reqPkg.channel &&
                semver.satisfies(pkg.version, reqPkg.version)
            );
            return Boolean(matchingPkg);
          });

          if (envPythonVersion === pythonVersion && isSubset) {
            console.log(`Using existing environment at ${envDir}`);
            return envDir;
          }
        }
        else {
          console.log(`Removing failed environment at ${envDir}`);
          rmSync(envDir, { recursive: true, force: true });
        }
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

  const envDir = join(baseDir, `python-${pythonVersion}`, envHash);

  if (!existsSync(baseDir)) {
    mkdirSync(baseDir, { recursive: true });
  }
  mkdirSync(envDir, { recursive: true });

  const packageList = requestedPackages
    .map((pkg) => {
      return `${pkg.name}${pkg.version !== "*" ? `=${pkg.version.replace(/,/g, " ")}` : ""}`;
    })
    .join(" ");

  const channels = [...new Set(requestedPackages.map((pkg) => pkg.channel || defaultChannel))];
  const channelOptions = channels.map((channel) => `-c ${channel}`).join(" ");

  console.log(`Creating new environment at ${envDir}...`);
  const condaCreateCmd = `conda create -y -p ${envDir} ${channelOptions} python=${pythonVersion} ${packageList}`;

  try {
    await runCommand(condaCreateCmd);
    const metadata = {
      pythonVersion,
      packages: await getInstalledPackages(envDir),
    };
    writeFileSync(join(envDir, "metadata.json"), JSON.stringify(metadata, null, 2), "utf-8");

    return envDir;
  } catch (error) {
    console.error(`Failed to create the environment: ${error.message}`);
    rmSync(envDir, { recursive: true, force: true });
    throw new Error(`Failed to create the environment: ${error.message}`);
  }
};

async function runCommand(command) {
  return new Promise((resolve, reject) => {
    const [cmd, ...args] = command.split(" ");
    const process = spawn(cmd, args, { stdio: "inherit", shell: true });

    process.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Command failed with exit code ${code}`));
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