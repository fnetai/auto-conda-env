import json
import tempfile
import shutil
from pathlib import Path
from hashlib import sha256
from datetime import datetime
from nanoid import generate as nanoid
from fnet_shell_flow import default as shell_flow
import semver
import subprocess

BASE_DIR = Path.home() / ".auto_conda_envs"


def default(args):
    """
    Main function to manage Conda environments.
    """
    if "envDir" in args:
        return handle_strict_env(args)
    else:
        return handle_flexible_env(args)

def handle_strict_env(args):
    """
    Handles strict environment creation using a specified `envDir`.
    """
    env_dir = Path(args["envDir"])
    python_version = args["pythonVersion"]
    packages = args.get("packages", [])
    default_channel = args.get("defaultChannel", "pypi")
    strict_channel_match = args.get("strictChannelMatch", False)

    is_packages_empty = len(packages) == 0

    requested_packages = (
        []
        if is_packages_empty
        else [
            {
                "package": pkg["package"],
                "version": pkg.get("version", "*"),
                "channel": pkg.get("channel", default_channel),
            }
            for pkg in packages
        ]
    )

    try:
        actual_python_version = get_python_version(env_dir)

        if satisfies_version(actual_python_version, python_version):
            if is_packages_empty:
                print(f"Using existing environment at {env_dir}")
                return environment(env_dir)

            metadata_path = env_dir / "metadata.json"
            if metadata_path.exists():
                metadata = json.loads(metadata_path.read_text())
                is_subset = all(
                    any(
                        pkg["package"] == req_pkg["package"]
                        and satisfies_version(req_pkg["version"], pkg["version"])
                        and (
                            not strict_channel_match or pkg["channel"] == req_pkg["channel"]
                        )
                        for pkg in metadata["installedPackages"]
                    )
                    for req_pkg in requested_packages
                )

                if is_subset:
                    print(f"Using existing environment at {env_dir}")
                    return environment(env_dir)

    except Exception as e:
        print(f"Failed to check environment at {env_dir}: {e}")

    create_environment(env_dir, python_version, requested_packages)
    return environment(env_dir)

def handle_flexible_env(args):
    """
    Handles environment creation without a pre-specified `envDir`.
    """
    python_version = args["pythonVersion"]
    packages = args.get("packages", [])
    default_channel = args.get("defaultChannel", "pypi")
    strict_channel_match = args.get("strictChannelMatch", False)

    is_packages_empty = len(packages) == 0

    requested_packages = (
        []
        if is_packages_empty
        else [
            {
                "package": pkg["package"],
                "version": pkg.get("version", "*"),
                "channel": pkg.get("channel", default_channel),
            }
            for pkg in packages
        ]
    )

    if BASE_DIR.exists():
        for env_dir in BASE_DIR.iterdir():
            if not env_dir.is_dir():
                continue

            try:
                actual_python_version = get_python_version(env_dir)

                if satisfies_version(actual_python_version, python_version):
                    if is_packages_empty:
                        print(f"Using existing environment at {env_dir}")
                        return environment(env_dir)

                    metadata_path = env_dir / "metadata.json"
                    if metadata_path.exists():
                        metadata = json.loads(metadata_path.read_text())
                        is_subset = all(
                            any(
                                pkg["package"] == req_pkg["package"]
                                and satisfies_version(req_pkg["version"], pkg["version"])
                                and (
                                    not strict_channel_match
                                    or pkg["channel"] == req_pkg["channel"]
                                )
                                for pkg in metadata["installedPackages"]
                            )
                            for req_pkg in requested_packages
                        )

                        if is_subset:
                            print(f"Using existing environment at {env_dir}")
                            return environment(env_dir)

            except Exception as e:
                print(f"Failed to check environment at {env_dir}: {e}")

    env_hash = sha256(
        (python_version + "".join(f"{pkg['package']}@{pkg['version']}@{pkg['channel']}" for pkg in requested_packages))
        .encode("utf-8")
    ).hexdigest()[:12]

    env_dir = BASE_DIR / env_hash
    create_environment(env_dir, python_version, requested_packages)
    return environment(env_dir)

def create_environment(env_dir, python_version, requested_packages):
    """
    Creates a new Conda environment and installs the requested packages.
    """
    env_dir.mkdir(parents=True, exist_ok=True)
    try:
        print(f"Creating environment with Python {python_version} at {env_dir}")
        shell_flow({
            "commands": [f"conda create -y -p {env_dir} python={python_version}"],
            "onError": "stop"
        })

        if requested_packages:
            pip_packages = [
                f"{pkg['package']}{semver_to_pip(pkg['version'])}"
                for pkg in requested_packages
                if pkg["version"] != "*"
            ]
            if pip_packages:
                print(f"Installing packages using pip: {' '.join(pip_packages)}")
                shell_flow({
                    "commands": [f"{env_dir}/bin/pip install {' '.join(pip_packages)}"],
                    "onError": "stop"
                })

        installed_packages = get_installed_packages(env_dir)
        metadata = {
            "createdAt": datetime.utcnow().isoformat(),
            "pythonVersion": python_version,
            "requestedPackages": requested_packages,
            "installedPackages": installed_packages,
        }

        (env_dir / "metadata.json").write_text(json.dumps(metadata, indent=2))
    except Exception as e:
        shutil.rmtree(env_dir, ignore_errors=True)
        raise RuntimeError(f"Failed to create environment: {e}")

def get_python_version(env_dir):
    """
    Retrieves the Python version of the specified Conda environment using subprocess.
    """
    python_bin = Path(env_dir) / "bin" / "python"
    try:
        result = subprocess.run(
            [str(python_bin), "--version"],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=True,
        )
        stdout = result.stdout.strip() or result.stderr.strip()
        if stdout.startswith("Python"):
            return stdout.split()[1]
        raise RuntimeError(f"Failed to parse Python version from output: {stdout}")
    except subprocess.CalledProcessError as e:
        raise RuntimeError(f"Error while retrieving Python version: {e.stderr.strip()}")

def get_installed_packages(env_dir):
    """
    Retrieves the list of installed packages in the Conda environment using subprocess.
    """
    try:
        result = subprocess.run(
            ["conda", "list", "-p", str(env_dir), "--json"],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=True,
        )
        packages = json.loads(result.stdout)
        return [
            {
                "package": pkg["name"],
                "version": pkg["version"],
                "channel": pkg.get("channel", "unknown"),
            }
            for pkg in packages
        ]
    except subprocess.CalledProcessError as e:
        raise RuntimeError(f"Error while retrieving installed packages: {e.stderr.strip()}")
    except json.JSONDecodeError as e:
        raise RuntimeError(f"Error parsing package list JSON: {str(e)}")

def environment(env_dir):
    """
    Provides utilities for interacting with the Conda environment.

    Args:
        env_dir (str): Path to the environment.

    Returns:
        dict: Utility functions for interacting with the environment.
    """
    env_path = Path(env_dir)

    def run_file(file, args=None, options=None):
        """
        Executes a Python file using the environment's Python interpreter.

        Args:
            file (str): Path to the Python file.
            args (list): List of command-line arguments.
            options (dict): Additional options for `fnet_shell_flow`.

        Returns:
            dict: Execution result.
        """
        args = args or []
        options = options or {}
        cmd = f"{env_path / 'bin' / 'python'} {file} {' '.join(map(str, args))}"
        return shell_flow({"commands": {"steps": [cmd], **options}})

    def run_bin(bin_name, args=None, options=None):
        """
        Executes a binary from the environment.

        Args:
            bin_name (str): Name of the binary to execute.
            args (list): List of command-line arguments.
            options (dict): Additional options for `fnet_shell_flow`.

        Returns:
            dict: Execution result.
        """
        args = args or []
        options = options or {}
        cmd = f"{env_path / 'bin' / bin_name} {' '.join(map(str, args))}"
        return shell_flow({"commands": {"steps": [cmd], **options}})

    def run_code(code, args=None, options=None):
        """
        Executes a block of Python code in the environment.

        Args:
            code (str): Python code to execute.
            args (list): List of command-line arguments.
            options (dict): Additional options for `fnet_shell_flow`.

        Returns:
            dict: Execution result.
        """
        args = args or []
        options = options or {}

        temp_script = Path(tempfile.gettempdir()) / f"{nanoid(12)}.py"
        try:
            temp_script.write_text(code, encoding="utf-8")
            cmd = f"{env_path / 'bin' / 'python'} {temp_script} {' '.join(map(str, args))}"
            return shell_flow({"commands": {"steps": [cmd], **options}})
        finally:
            temp_script.unlink(missing_ok=True)

    return {
        "envDir": str(env_path),
        "pythonBin": str(env_path / "bin" / "python"),
        "pipBin": str(env_path / "bin" / "pip"),
        "runFile": run_file,
        "runBin": run_bin,
        "runCode": run_code,
    }

def normalize_version(version):
    """
    Converts a version string to a SemVer-compliant format by appending '.0' if necessary.

    Args:
        version (str): The version string to normalize (e.g., "3.8").

    Returns:
        str: SemVer-compliant version string (e.g., "3.8.0").
    """
    parts = version.split(".")
    while len(parts) < 3:
        parts.append("0")
    return ".".join(parts)

def satisfies_version(version, constraint):
    """
    Check if a version satisfies a given SemVer constraint.

    Args:
        version (str): The version to check (e.g., "2.25.0").
        constraint (str): The constraint to satisfy (e.g., ">=2.25.0,<3.0.0").

    Returns:
        bool: True if the version satisfies the constraint, False otherwise.
    """
    version = normalize_version(version)  # Normalize the version

    try:
        semver.Version.parse(version)  # Ensure the version is valid SemVer
    except ValueError:
        raise ValueError(f"Invalid version: {version}")

    # Split compound constraints (e.g., ">=2.25.0,<3.0.0")
    for part in constraint.split(","):
        part = part.strip()
        if part.startswith(">="):
            if semver.compare(version, normalize_version(part[2:])) < 0:
                return False
        elif part.startswith(">"):
            if semver.compare(version, normalize_version(part[1:])) <= 0:
                return False
        elif part.startswith("<="):
            if semver.compare(version, normalize_version(part[2:])) > 0:
                return False
        elif part.startswith("<"):
            if semver.compare(version, normalize_version(part[1:])) >= 0:
                return False
        elif part.startswith("=="):
            if semver.compare(version, normalize_version(part[2:])) != 0:
                return False
        elif part == "*":
            return True  # Matches any version
        else:
            # For exact matches
            if semver.compare(version, normalize_version(part)) != 0:
                return False

    return True

def semver_to_pip(version):
    """
    Converts a SemVer-compatible version string to a pip-compatible version string.

    Args:
        version (str): The SemVer version string to convert.

    Returns:
        str: Pip-compatible version string.
    """
    if not version or not isinstance(version, str) or version.strip() == "":
        return ""  # Return empty string for undefined, null, or empty input

    version = version.strip()

    # Handle exact versions (e.g., "1.2.3")
    if semver.Version.parse(version):
        return f"=={version}"

    # Handle valid ranges (e.g., "^1.2.3", "~1.2.3")
    if semver.VersionRange(version):
        ranges = semver.VersionRange(version)
        constraints = []
        for range_part in str(ranges).split("||"):  # Handle "OR" conditions
            range_constraints = []
            for constraint in range_part.strip().split():
                if constraint.startswith("~"):
                    base = semver.min_version(constraint)
                    next_minor = f"{base.major}.{base.minor + 1}.0"
                    range_constraints.append(f">={base},<{next_minor}")
                elif constraint.startswith("^"):
                    base = semver.min_version(constraint)
                    next_major = f"{base.major + 1}.0.0"
                    range_constraints.append(f">={base},<{next_major}")
                elif constraint == "*":
                    range_constraints.append("")  # No version constraint for "*"
                elif semver.Version.parse(constraint):
                    range_constraints.append(f"=={constraint}")
                else:
                    range_constraints.append(constraint)  # Keep other constraints as-is
            constraints.append(",".join(filter(None, range_constraints)))  # Join with comma

        return " || ".join(constraints)  # Join "OR" conditions

    raise ValueError(f"Invalid SemVer version: {version}")

if __name__ == "__main__":
    # Test arguments for environment creation
    args = {
        "pythonVersion": "3.8",
        "packages": [
            {"package": "requests", "version": ">=2.25.0,<3.0.0"},
            {"package": "numpy", "version": "^1.21.0"},
        ],
        "defaultChannel": "pypi",
        "strictChannelMatch": False,
    }

    try:
        # Step 1: Create the environment
        env = default(args)
        print(f"Environment created at: {env['envDir']}")

        # Step 2: Use `runFile` to execute a Python script
        script_path = "/tmp/test_script.py"
        with open(script_path, "w") as script_file:
            script_file.write("import requests\nprint('Requests version:', requests.__version__)\n")

        print("\nRunning script:")
        result_file = env["runFile"](script_path)
        print("Script Output:", result_file)

        # Step 3: Use `runBin` to check installed packages
        print("\nChecking installed packages:")
        result_bin = env["runBin"]("pip", ["list"])
        print("Installed Packages:", result_bin)

        # Step 4: Use `runCode` to execute Python code inline
        print("\nRunning inline Python code:")
        result_code = env["runCode"]("import numpy as np\nprint('Numpy version:', np.__version__)")
        print("Inline Code Output:", result_code)

    except Exception as e:
        print(f"Error during test: {e}")