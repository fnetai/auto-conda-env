# Developer Guide for @fnet/auto-conda-env

## Overview
`@fnet/auto-conda-env` is an npm library designed to help developers efficiently manage Conda environments. The library automates the creation and reuse of Conda environments based on specified Python versions and package dependencies. It checks existing environments and reuses them if a match is found, reducing setup time and resource use.

## Installation
You can install the library using either npm or yarn. Here are the commands:

```bash
npm install @fnet/auto-conda-env
```
Or, if you prefer Yarn:
```bash
yarn add @fnet/auto-conda-env
```

## Usage
Here is a basic guide on using `@fnet/auto-conda-env` to manage Conda environments programmatically.

### Create or Reuse an Environment
To create or reuse an environment, you'll need to specify the Python version and package requirements:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

const setupEnvironment = async () => {
  try {
    const env = await autoCondaEnv({
      pythonVersion: '3.8',
      packages: [
        { name: 'numpy', version: '^1.21.0' },
        { name: 'pandas', version: '^1.3.0' },
      ],
    });

    console.log('Environment directory:', env.envDir);
  } catch (error) {
    console.error('Failed to setup environment:', error);
  }
};

setupEnvironment();
```

## Examples
Here are a few code snippets illustrating how to utilize the core functionalities of the library:

### Running a Python Script in an Environment
After setting up the environment, you can execute Python scripts with the environment's interpreter:

```javascript
const { pythonBin, runFile } = await autoCondaEnv({
  pythonVersion: '3.8',
  packages: [{ name: 'requests' }],
});

await runFile('path/to/your/script.py');
```

### Running Python Code Dynamically
Execute Python code directly without needing a separate script file:

```javascript
const { runCode } = await autoCondaEnv({
  pythonVersion: '3.8',
  packages: [{ name: 'requests' }],
});

await runCode(`
import requests
response = requests.get('https://api.example.com/data')
print(response.json())
`);
```

## Acknowledgement
`@fnet/auto-conda-env` leverages the `fnet-shell-flow` library for command execution within Conda environments, which greatly simplifies handling of shell processes.