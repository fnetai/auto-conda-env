import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { exec } from 'node:child_process';
import fnetShellFlow from '@fnet/shell-flow';
import semver from 'semver';
import os from 'node:os';
import path from 'node:path';

const baseDir = join(homedir(), '.auto_conda_envs');

/**
 * Dynamically manages Python environments. Reuses environments if packages match.
 *
 * @param {Object} args - Input arguments for environment creation.
 * @param {string} args.pythonVersion - Desired Python version.
 * @param {Array} args.packages - Array of package definitions (package, version, channel).
 * @param {string} [args.defaultChannel="pypi"] - Default channel for unspecified packages.
 * @param {boolean} [args.strictChannelMatch=false] - Strict channel matching for packages.
 * @param {string} [args.envType="conda"] - Environment type: 'conda' or 'venv'.
 * @returns {Promise<Object>} - Environment details and utility functions.
 */
export default async (args) => {
  // Set default envType to 'conda' for backward compatibility
  args = { envType: 'conda', ...args };

  if (!Reflect.has(args, 'envDir'))
    return await handleFlexibleEnv(args);
  else
    return await handleStrictEnv(args);
};

async function handleStrictEnv(args) {
  let { envDir = "./.conda", pythonVersion = "3.12", packages = [], defaultChannel = 'pypi', strictChannelMatch = false, envType = 'conda' } = args;

  envDir = path.resolve(envDir);

  if (!pythonVersion || !Array.isArray(packages)) {
    throw new Error("Invalid arguments: 'pythonVersion' and 'packages' are required.");
  }

  const isPackagesEmpty = packages.length === 0;

  const requestedPackages = isPackagesEmpty
    ? []
    : packages.map((pkg) => ({
      package: pkg.package,
      version: pkg.version ? semver.validRange(pkg.version) || '*' : '*',
      channel: pkg.channel || defaultChannel,
    }));

  const env = environment({ envDir, envType });

  try {

    const actualPythonVersion = await getPythonVersion(env);

    // Check for Python version compatibility
    if (semver.satisfies(actualPythonVersion, pythonVersion)) {
      if (isPackagesEmpty) {
        // If packages are empty, match on Python version alone
        console.log(`Using existing environment at ${envDir}`);
        return env;
      }

      // Check for package match when packages are provided
      const metadataPath = join(envDir, 'metadata.json');
      if (existsSync(metadataPath)) {
        const metadata = JSON.parse(readFileSync(metadataPath, 'utf-8'));
        const isSubset = requestedPackages.every((reqPkg) =>
          metadata.installedPackages.some(
            (pkg) =>
              pkg.package === reqPkg.package &&
              semver.satisfies(pkg.version, reqPkg.version) &&
              (!strictChannelMatch || pkg.channel === reqPkg.channel)
          )
        );

        if (isSubset) {
          console.log(`Using existing environment at ${envDir}`);
          return env;
        }
      }
    }
  } catch (err) {
    console.warn(`Failed to check environment at ${envDir}: ${err.message}`);
  }

  mkdirSync(envDir, { recursive: true });

  // Create environment based on type
  try {
    console.log(`Creating ${envType} environment with Python ${pythonVersion} at ${envDir}`);

    if (envType === 'venv') {
      // Create venv environment
      await createVenvEnvironment(envDir, pythonVersion);
    } else {
      const condaBin = await findCondaBinary();

      // Create conda environment
      await fnetShellFlow({
        commands: args.name ? [`${condaBin} create -y -n ${args.name} -p ${envDir} python=${pythonVersion}`] : [`${condaBin} create -y -p ${envDir} python=${pythonVersion}`],
        onError: 'stop',
      });
    }

    // Step 2: Install packages using pip
    if (!isPackagesEmpty) {
      const pipPackages = requestedPackages
        .map((pkg) =>
          pkg.version !== '*'
            ? `"${pkg.package}${semverToPip(pkg.version)}"` // Combine package and version constraint correctly
            : pkg.package
        )
        .join(' ');

      if (pipPackages) {
        console.log(`Installing packages using pip: ${pipPackages}`);
        await fnetShellFlow({
          commands: [`${env.pipBin} install ${pipPackages}`],
          onError: 'stop',
        });
      }
    }

    const installedPackages = await getInstalledPackages(envDir, envType);
    const metadata = {
      createdAt: new Date().toISOString(),
      pythonVersion,
      envType,
      requestedPackages,
      installedPackages,
    };

    writeFileSync(join(envDir, 'metadata.json'), JSON.stringify(metadata, null, 2), 'utf-8');
    return env;
  } catch (error) {
    console.error(`Environment setup failed: ${error.message}`);
    rmSync(envDir, { recursive: true, force: true });
    throw new Error(`Failed to create environment: ${error.message}`);
  }
}

async function handleFlexibleEnv(args) {
  const { pythonVersion = "3.12", packages = [], defaultChannel = 'pypi', strictChannelMatch = false, envType = 'conda' } = args;

  if (!pythonVersion || !Array.isArray(packages)) {
    throw new Error("Invalid arguments: 'pythonVersion' and 'packages' are required.");
  }

  const isPackagesEmpty = packages.length === 0;

  const requestedPackages = isPackagesEmpty
    ? []
    : packages.map((pkg) => ({
      package: pkg.package,
      version: pkg.version ? semver.validRange(pkg.version) || '*' : '*',
      channel: pkg.channel || defaultChannel,
    }));

  // Check existing environments
  const envDirs = existsSync(baseDir)
    ? readdirSync(baseDir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory())
      .map((dirent) => join(baseDir, dirent.name))
    : [];

  for (const envDir of envDirs) {
    // Check metadata to determine environment type
    let envType = 'conda';
    const metadataPath = join(envDir, 'metadata.json');
    if (existsSync(metadataPath)) {
      try {
        const metadata = JSON.parse(readFileSync(metadataPath, 'utf-8'));
        if (metadata.envType) {
          envType = metadata.envType;
        }
      } catch (err) {
        // If metadata can't be read, assume conda as default
        console.warn(`Failed to read metadata at ${envDir}: ${err.message}`);
      }
    }

    const env = environment({ envDir, envType });

    try {
      const actualPythonVersion = await getPythonVersion(env);

      // Check for Python version compatibility
      if (semver.satisfies(actualPythonVersion, pythonVersion)) {
        if (isPackagesEmpty) {
          // If packages are empty, match on Python version alone
          console.log(`Using existing environment at ${envDir}`);
          return env;
        }

        // Check for package match when packages are provided
        const metadataPath = join(envDir, 'metadata.json');
        if (existsSync(metadataPath)) {
          const metadata = JSON.parse(readFileSync(metadataPath, 'utf-8'));
          const isSubset = requestedPackages.every((reqPkg) =>
            metadata.installedPackages.some(
              (pkg) =>
                pkg.package === reqPkg.package &&
                semver.satisfies(pkg.version, reqPkg.version) &&
                (!strictChannelMatch || pkg.channel === reqPkg.channel)
            )
          );

          if (isSubset) {
            console.log(`Using existing environment at ${envDir}`);
            return env;
          }
        }
      }
    } catch (err) {
      console.warn(`Failed to check environment at ${envDir}: ${err.message}`);
    }
  }

  // Generate environment hash and directory
  const envHash = createHash('sha256')
    .update(
      pythonVersion +
      (isPackagesEmpty
        ? '' // No additional package info for empty packages
        : requestedPackages
          .map((pkg) => `${pkg.package}@${pkg.version || '*'}@${pkg.channel}`)
          .sort()
          .join(','))
    )
    .digest('hex')
    .substring(0, 12);

  const envDir = join(baseDir, envHash);
  mkdirSync(envDir, { recursive: true });

  const env = environment({ envDir, envType });

  // Create environment based on type
  try {
    console.log(`Creating ${envType} environment with Python ${pythonVersion} at ${envDir}`);

    if (envType === 'venv') {
      // Create venv environment
      await createVenvEnvironment(envDir, pythonVersion);
    } else {
      // Create conda environment
      await fnetShellFlow({
        commands: args.name ? [`conda create -y -n ${args.name} -p ${envDir} python=${pythonVersion}`] : [`conda create -y -p ${envDir} python=${pythonVersion}`],
        onError: 'stop',
      });
    }

    // Step 2: Install packages using pip
    if (!isPackagesEmpty) {
      const pipPackages = requestedPackages
        .map((pkg) =>
          pkg.version !== '*'
            ? `"${pkg.package}${semverToPip(pkg.version)}"` // Combine package and version constraint correctly
            : pkg.package
        )
        .join(' ');

      if (pipPackages) {
        console.log(`Installing packages using pip: ${pipPackages}`);
        await fnetShellFlow({
          commands: [`${env.pipBin} install ${pipPackages}`],
          onError: 'stop',
        });
      }
    }


    const installedPackages = await getInstalledPackages(envDir, envType);
    const metadata = {
      createdAt: new Date().toISOString(),
      pythonVersion,
      envType,
      requestedPackages,
      installedPackages,
    };

    writeFileSync(join(envDir, 'metadata.json'), JSON.stringify(metadata, null, 2), 'utf-8');

    return env;
  } catch (error) {
    console.error(`Environment setup failed: ${error.message}`);
    rmSync(envDir, { recursive: true, force: true });
    throw new Error(`Failed to create environment: ${error.message}`);
  }
}

/**
 * Retrieves the Python version of a given Conda environment.
 *
 * @param {string} envDir - Path to the Conda environment.
 * @returns {Promise<string>} - The Python version (e.g., "3.9.7").
 */
async function getPythonVersion(env) {
  return new Promise((resolve, reject) => {
    const pythonBin = env.pythonBin;
    exec(`${pythonBin} --version`, (err, stdout) => {
      if (err) return reject(new Error(`Failed to get Python version: ${err.message}`));
      const versionMatch = stdout.trim().match(/Python\s([\d.]+)/);
      if (versionMatch) {
        resolve(versionMatch[1]); // Return the version (e.g., "3.9.7")
      } else {
        reject(new Error('Python version not found.'));
      }
    });
  });
}

/**
 * Lists installed packages in the given Conda environment.
 *
 * @param {string} envDir - Path to the Conda environment.
 * @param {string} [envType='conda'] - Environment type: 'conda' or 'venv'.
 * @returns {Promise<Array>} - List of installed packages.
 */
async function getInstalledPackages(envDir, envType = 'conda') {
  if (envType === 'venv') {
    return getVenvInstalledPackages(envDir);
  }

  return new Promise((resolve, reject) => {
    exec(`conda list -p ${envDir} --json`, (err, stdout) => {
      if (err) return reject(new Error('Failed to retrieve installed packages.'));
      try {
        const packages = JSON.parse(stdout);
        resolve(
          packages.map((pkg) => ({
            package: pkg.name,
            version: pkg.version,
            channel: pkg.channel || 'unknown',
          }))
        );
      } catch {
        reject(new Error('Error parsing package list.'));
      }
    });
  });
}

/**
 * Lists installed packages in the given venv environment.
 *
 * @param {string} envDir - Path to the venv environment.
 * @returns {Promise<Array>} - List of installed packages.
 */
async function getVenvInstalledPackages(envDir) {
  const env = environment({ envDir });
  return new Promise((resolve, reject) => {
    exec(`${env.pipBin} list --format=json`, (err, stdout) => {
      if (err) return reject(new Error('Failed to retrieve installed packages.'));
      try {
        const packages = JSON.parse(stdout);
        resolve(
          packages.map((pkg) => ({
            package: pkg.name,
            version: pkg.version,
            channel: 'pypi', // venv packages are always from PyPI
          }))
        );
      } catch {
        reject(new Error('Error parsing package list.'));
      }
    });
  });
}

/**
 * Provides utilities for interacting with the environment.
 *
 * @param {Object} options - Configuration for the environment.
 * @param {string} options.envDir - Path to the environment.
 * @param {string} [options.envType='conda'] - Environment type: 'conda' or 'venv'.
 * @returns {Object} - Utility functions for the environment.
 */
function environment({ envDir, envType = 'conda' }) {
  const isWindows = process.platform === 'win32';
  const isVenv = envType === 'venv';

  // Both conda and venv have the same structure for Python binary on Unix
  // but different on Windows
  let pythonPath;
  if (isWindows) {
    // Windows paths differ between conda and venv
    if (isVenv) {
      pythonPath = join(envDir, 'Scripts', 'python.exe');
    } else {
      pythonPath = join(envDir, 'python.exe');
    }
  } else {
    // Unix paths are the same for both
    pythonPath = join(envDir, 'bin', 'python');
  }

  // Pip paths
  let pipPath;
  if (isWindows) {
    pipPath = join(envDir, 'Scripts', 'pip.exe');
  } else {
    pipPath = join(envDir, 'bin', 'pip');
  }

  const runFile = async (file, args = [], options = {}) => {
    const cmd = `${pythonPath} ${file} ${args?.join(' ')}`;
    return await fnetShellFlow({ commands: { steps: [cmd], ...options } });
  }

  const runCode = async (code, args = [], options = {}) => {
    const { nanoid } = await import('nanoid');
    const tempScript = join(os.tmpdir(), `${nanoid()}.py`);
    writeFileSync(tempScript, code, 'utf-8');
    try {
      const cmd = `${pythonPath} ${tempScript} ${args?.join(' ')}`;
      return await fnetShellFlow({ commands: { steps: [cmd], ...options } });
    } finally {
      rmSync(tempScript, { force: true });
    }
  }

  const runPip = async (args = [], options = {}) => {
    const cmd = `${pipPath} ${args?.join(' ')}`;
    return await fnetShellFlow({ commands: { steps: [cmd], ...options } });
  }

  const runBin = async (bin, args = [], options = {}) => {
    const binPath = join(envDir, isWindows ? 'Scripts' : 'bin', isWindows ? `${bin}.exe` : bin);
    const cmd = `${binPath} ${args?.join(' ')}`;
    return await fnetShellFlow({ commands: { steps: [cmd], ...options } });
  }

  const run = async ({ file, code, args, options } = {}) => {
    if (file) {
      return await runFile(file, args, options);
    } else if (code) {
      return await runCode(code, args, options);
    } else {
      throw new Error('Either file or code must be provided.');
    }
  }

  return {
    envDir,
    pythonBin: pythonPath,
    pipBin: pipPath,
    // @ai: It uses current conda's env python bin to execute or run a python file or code snippet.
    run,
    // @ai: It uses current conda's env python bin to execute or run a python file.
    runFile,
    // @ai: It uses current conda's env python bin to execute or run a python code snippet.
    runCode,
    // @ai: It uses current conda's env pip bin to execute or run a pip command.
    runPip,
    // @ai: It uses current conda's env bin to execute or run a bin command.
    runBin,
  };
}

/**
 * Converts a SemVer-compatible version string to a pip-compatible version string.
 *
 * @param {string} version - The SemVer version string to convert.
 * @returns {string} - The pip-compatible version string.
 */

/**
 * Creates a Python virtual environment using venv.
 *
 * @param {string} envDir - Path where the environment should be created.
 * @param {string} pythonVersion - Desired Python version.
 * @returns {Promise<void>} - Resolves when environment is created.
 */
async function createVenvEnvironment(envDir, pythonVersion) {
  // Find the appropriate Python binary based on version
  const pythonBinary = await findPythonBinary(pythonVersion);

  // Create the venv
  await fnetShellFlow({
    commands: [`${pythonBinary} -m venv ${envDir}`],
    onError: 'stop',
  });
}

/**
 * Finds a Python binary that matches the requested version.
 *
 * @param {string} requestedVersion - Desired Python version.
 * @returns {Promise<string>} - Path to the Python binary.
 */
async function findPythonBinary(requestedVersion) {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;

  // Try common Python binary names based on the requested version
  const possibleBinaries = [
    `python${requestedVersion}`,
    `python${requestedVersion.split('.')[0]}`,
    'python3',
    'python'
  ];

  for (const binary of possibleBinaries) {
    try {
      // Check if this binary exists and get its version
      const versionOutput = await new Promise((resolve, reject) => {
        exec(`${binary} --version`, (err, stdout, stderr) => {
          if (err) reject(err);
          else resolve(stdout || stderr);
        });
      });

      const versionMatch = versionOutput.trim().match(/Python\s([\d.]+)/);
      if (versionMatch) {
        const actualVersion = versionMatch[1];
        if (semver.satisfies(actualVersion, requestedVersion)) {
          return binary;
        }
      }
    } catch (err) {
      // Binary doesn't exist or can't be executed, try the next one
      continue;
    }
  }

  throw new Error(`No Python binary found that satisfies version ${requestedVersion}`);
}
async function findCondaBinary() {
  if (process.env.CONDA_BIN) return process.env.CONDA_BIN;

  const possibleBinaries = [
    'conda',
    'mamba',
  ];

  for (const binary of possibleBinaries) {
    try {
      await new Promise((resolve, reject) => {
        exec(`${binary} --version`, (err, stdout, stderr) => {
          if (err) reject(err);
          else resolve(stdout || stderr);
        });
      });
      return binary;
    } catch (err) {
      continue;
    }
  }

  throw new Error(`No conda binary found.`);
}

function semverToPip(version) {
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
