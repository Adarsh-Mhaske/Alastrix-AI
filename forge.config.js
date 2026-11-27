const path = require('path');
const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

const windowsCertFile = process.env.WINDOWS_CSC_FILE || process.env.CSC_LINK || '';
const windowsCertPassword = process.env.WINDOWS_CSC_KEY_PASSWORD || process.env.CSC_KEY_PASSWORD || '';
const windowsSignParams = process.env.WINDOWS_SIGN_PARAMS || '';

const squirrelConfig = {
    name: 'alastrix',
    productName: 'Alastrix',
    shortcutName: 'Alastrix',
    authors: 'Alastrix',
    description: 'Alastrix Desktop AI Copilot',
    setupIcon: path.join(__dirname, 'assets/icons/alastrix.ico'),
    // RFC-3161 timestamp server used with Authenticode signing.
    rfc3161TimeStampServer: 'http://timestamp.digicert.com',
};

if (windowsCertFile) {
    squirrelConfig.certificateFile = windowsCertFile;
    if (windowsCertPassword) {
        squirrelConfig.certificatePassword = windowsCertPassword;
    }
} else if (windowsSignParams) {
    squirrelConfig.signWithParams = windowsSignParams;
}

module.exports = {
    packagerConfig: {
        asar: true,
        name: 'Alastrix',
        executableName: 'Alastrix',
        icon: path.join(__dirname, 'assets/icons/alastrix'),
        prune: true,
        win32metadata: {
            CompanyName: 'Alastrix',
            ProductName: 'Alastrix',
            FileDescription: 'Alastrix Desktop AI Copilot',
            OriginalFilename: 'Alastrix.exe',
        },
        // Exclude source maps, backend proxy, AGENTS.md, and dev/build artifacts from ASAR.
        ignore: [
            /^\/backend($|\/)/,
            /^\/AGENTS\.md$/i,
            /^\/README\.md$/i,
            /^\/\.git($|\/)/,
            /^\/\.gitignore$/i,
            /^\/\.vscode($|\/)/,
            /^\/\.github($|\/)/,
            /^\/\.env/i,
            /^\/out($|\/)/,
            /^\/brag-output[^/]*($|\/)/,
            /^\/tests?($|\/)/,
            /\.map$/i,
            /\.d\.cts$/i,
            /\.d\.mts$/i,
            /\.d\.ts$/i,
            /\.tsbuildinfo$/i,
            /\.log$/i,
            /\.ps1$/i,
            /\.sh$/i,
        ],
    },
    rebuildConfig: {},
    makers: [
        {
            name: '@electron-forge/maker-squirrel',
            config: squirrelConfig,
        },
        {
            name: '@electron-forge/maker-zip',
            platforms: ['darwin', 'win32'],
        },
    ],
    plugins: [
        new FusesPlugin({
            version: FuseVersion.V1,
            [FuseV1Options.RunAsNode]: false,
            [FuseV1Options.EnableCookieEncryption]: true,
            [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
            [FuseV1Options.EnableNodeCliInspectArguments]: false,
            [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
            [FuseV1Options.OnlyLoadAppFromAsar]: true,
        }),
    ],
};
