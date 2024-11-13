# Developer Guide for `@fnet/auto-conda-env`

## Overview

The `@fnet/auto-conda-env` library simplifies the management of Conda environments by dynamically creating and reusing environments based on specified Python and package requirements. This tool is designed to streamline the workflow of developers who frequently need to set up Python environments with specific dependencies. By leveraging this library, you can ensure consistency in package versions and maximize efficiency by reusing pre-existing environments when possible.

## Installation

To install `@fnet/auto-conda-env`, you can use npm or yarn. This will automatically handle all necessary dependencies.

```bash
npm install @fnet/auto-conda-env
```

Or using yarn:

```bash
yarn add @fnet/auto-conda-env
```

## Usage

The library provides a simple interface to create or reuse Conda environments. Below is a step-by-step example of how to use the library in a typical use case.

### Create or Use Environment

To create or reuse a Conda environment, use the main function exported by the library. You need to specify the desired Python version and packages. The function will either reuse a compatible environment or create a new one if necessary.

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

(async () => {
  const environment = await autoCondaEnv({
    pythonVersion: '3.9',
    packages: [
      { package: 'numpy', version: '^1.21.0' },
      { package: 'pandas' } // Latest version will be used
    ],
    defaultChannel: 'conda-forge' // Optional, defaults to 'pypi'
  });

  console.log(`Environment directory: ${environment.envDir}`);
  
  // Run a Python script within the environment
  await environment.runFile('example.py', ['arg1', 'arg2']);
})();
```

### Utility Functions

Once you have an environment, you can interact with it using utility functions provided by the environment object:

- **`runFile(filePath, args, options)`**: Run a Python script with the specified arguments.
- **`runBin(bin, args, options)`**: Execute a binary within the environment with specified arguments.
- **`runCode(code, args, options)`**: Run a block of Python code directly, useful for testing snippets or one-off tasks.

```javascript
// Running a binary command within the environment
await environment.runBin('python', ['-m', 'http.server', '8000']);

// Running a Python code snippet
await environment.runCode(`
print("Hello from Python code!")
`, []);
```

## Examples

Here are some additional examples showcasing core functionalities:

### Reusing an Environment

If the same environment has been previously created, the library will reuse it for efficiency.

```javascript
const env = await autoCondaEnv({
  pythonVersion: '3.9',
  packages: [{ package: 'flask', version: '^2.0.0' }]
});

// Reusing the environment in subsequent runs
const reusedEnv = await autoCondaEnv({
  pythonVersion: '3.9',
  packages: [{ package: 'flask', version: '^2.0.0' }]
});
```

## Acknowledgment

The development of `@fnet/auto-conda-env` relies on contributions and ideas from developers utilizing Conda for managing Python environments.