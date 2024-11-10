# @fnet/auto-conda-env Developer Guide

## Overview

The `@fnet/auto-conda-env` library provides a convenient way to manage Conda environments dynamically. It facilitates the creation and reuse of Conda environments based on specified Python versions and packages, optimizing resource usage by preventing redundant environment creation. This makes it particularly useful for scenarios where environments need to be spun up quickly with specific package configurations.

## Installation

To install the `@fnet/auto-conda-env` library, use either npm or yarn:

```bash
npm install @fnet/auto-conda-env
```

or

```bash
yarn add @fnet/auto-conda-env
```

## Usage

This library offers a straightforward API to manage Conda environments. Use the primary function to create or retrieve an existing environment that matches the specified criteria.

```javascript
import manageCondaEnvironment from '@fnet/auto-conda-env';

// Define environment requirements
const envArgs = {
  pythonVersion: "3.9",
  packages: [
    { name: "numpy", version: "^1.21.0", channel: "conda-forge" },
    { name: "pandas", version: "^1.3.0" },
  ],
  defaultChannel: "conda-forge",
  strictChannelMatch: false,
};

// Create or reuse a matching Conda environment
manageCondaEnvironment(envArgs)
  .then((envPath) => {
    console.log(`Environment is ready at: ${envPath}`);
  })
  .catch((error) => {
    console.error(`Failed to manage environment: ${error.message}`);
  });
```

## Examples

Here are some examples demonstrating the core functionality of the library:

### Example 1: Basic Environment Creation

Request a basic environment with specified Python version and packages:

```javascript
manageCondaEnvironment({
  pythonVersion: "3.8",
  packages: [
    { name: "scipy", version: "1.6.0" }
  ]
}).then(envPath => {
  console.log(`Environment created or found at: ${envPath}`);
}).catch(err => {
  console.error(err);
});
```

### Example 2: Using Custom Channels

Specify custom channels for package installations:

```javascript
manageCondaEnvironment({
  pythonVersion: "3.8",
  packages: [
    { name: "matplotlib", version: ">=3.4.0", channel: "conda-forge" },
    { name: "requests", version: "^2.25.0" }
  ],
  defaultChannel: "defaults" // Optional: Default is "conda-forge"
}).then(envPath => {
  console.log(`Custom channel environment at: ${envPath}`);
}).catch(err => {
  console.error(err);
});
```

## Acknowledgement

This library leverages Conda to manage environments. Conda is a popular open-source package, and environment management system widely used in data science and Python development.