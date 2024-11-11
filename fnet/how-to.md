# @fnet/auto-conda-env Developer Guide

## Overview

The `@fnet/auto-conda-env` library facilitates the dynamic management of Conda environments, optimizing the reuse of existing environments based on package requirements. Developers can specify Python versions and package dependencies to automatically handle the creation and management of the appropriate Conda environments. This library ensures that configurations are maintained efficiently, by checking for existing environments with matching specifications before creating new ones.

## Installation

To use `@fnet/auto-conda-env` in your project, install it via npm or yarn:

```bash
npm install @fnet/auto-conda-env
```

Or using Yarn:

```bash
yarn add @fnet/auto-conda-env
```

## Usage

The main function provided by the library allows you to create or reuse a Conda environment based on specified parameters, which include the Python version and required packages.

### Basic Usage

Here is a simple example demonstrating how to utilize the library:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

(async () => {
  try {
    const env = await autoCondaEnv({
      pythonVersion: '3.8',
      packages: [
        { name: 'numpy', version: '>=1.21.0' },
        { name: 'pandas', channel: 'conda-forge' }
      ]
    });

    console.log(`Environment created at: ${env.envDir}`);

    // Execute a Python file within the created environment
    await env.runFile('path/to/script.py');

    // Execute Python code directly
    await env.runCode('print("Hello, Conda!")');
  } catch (error) {
    console.error(`Error managing environment: ${error.message}`);
  }
})();
```

### Handling Errors

The library will throw errors if the environment setup fails. Using try-catch blocks is recommended to handle any potential issues.

## Examples

Below are some example snippets showing different ways to use the library.

### Creating an Environment with Multiple Channels

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

(async () => {
  const env = await autoCondaEnv({
    pythonVersion: '3.9',
    packages: [
      { name: 'scipy', version: '^1.6.0', channel: 'default' },
      { name: 'matplotlib', channel: 'conda-forge' }
    ],
    strictChannelMatch: true
  });

  console.log(`Environment with specified channels created at: ${env.envDir}`);
})();
```

### Running Python Code in the Environment

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

(async () => {
  const env = await autoCondaEnv({
    pythonVersion: '3.7',
    packages: [
      { name: 'requests', version: '>=2.25.1' }
    ]
  });

  await env.runCode(`
    import requests
    response = requests.get('https://api.example.com/data')
    print(response.status_code)
  `);
})();
```

## Acknowledgement

This library builds on top of various tools and methodologies developed by the open-source community. Special thanks to contributors for maintaining the packages that this library relies on.