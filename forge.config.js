const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');
const windowsAsr = process.platform === 'win32' && process.arch === 'x64';
const { files, caches, prepareModels } = require('./src/utils/tinyasr-models');
const modelStage = require('node:path').join(__dirname, 'out', 'asr', 'models');

module.exports = {
    hooks: {
        prePackage: async () => {
            if (!windowsAsr) return;
            require('node:child_process').execFileSync('node', ['scripts/build-asr.js'], { stdio: 'inherit' });
            await prepareModels(modelStage, caches);
        },
    },
    packagerConfig: {
        asar: true,
        ignore: [
            /^\/(out|native|docs|test|scripts)(\/|$)/,
            // The resume importer uses the browser build and its text worker only.
            /^\/node_modules\/@napi-rs\/canvas(?:-|\/|$)/,
            /^\/node_modules\/pdfjs-dist\/(?!(?:package\.json|LICENSE|build(?:\/pdf(?:\.worker)?\.min\.mjs)?)$)/,
        ],
        extraResource: [
            './src/assets/SystemAudioDump',
            ...(windowsAsr
                ? [
                      './out/asr/release/cheatcode-asr.exe',
                      './native/tinyasr/NOTICE.txt',
                      './native/tinyasr/TinyASR-LICENSE.txt',
                      // Ship only the two pinned models alongside the worker, outside app.asar.
                      ...files.map(file => './out/asr/models/' + file.name),
                  ]
                : []),
        ],
        name: 'Cheatcode-Ai',
        icon: 'src/assets/logo',
        // use `security find-identity -v -p codesigning` to find your identity
        // for macos signing
        // also fuck apple
        // osxSign: {
        //    identity: '<paste your identity here>',
        //   optionsForFile: (filePath) => {
        //       return {
        //           entitlements: 'entitlements.plist',
        //       };
        //   },
        // },
        // notarize if off cuz i ran this for 6 hours and it still didnt finish
        // osxNotarize: {
        //    appleId: 'your apple id',
        //    appleIdPassword: 'app specific password',
        //    teamId: 'your team id',
        // },
    },
    rebuildConfig: {},
    makers: [
        {
            name: '@electron-forge/maker-squirrel',
            config: {
                // Keep the Windows installer ID stable so existing installs can update in place.
                name: 'neurocue-ai',
                setupExe: 'Cheatcode-Ai-' + require('./package.json').version + '-Setup.exe',
                setupIcon: require('node:path').resolve(__dirname, 'src/assets/logo.ico'),
                productName: 'Cheatcode-Ai',
                shortcutName: 'Cheatcode-Ai',
                createDesktopShortcut: true,
                createStartMenuShortcut: true,
            },
        },
        {
            name: '@electron-forge/maker-dmg',
            platforms: ['darwin'],
        },
        {
            name: '@reforged/maker-appimage',
            platforms: ['linux'],
            config: {
                options: {
                    name: 'Cheatcode-Ai',
                    productName: 'Cheatcode-Ai',
                    genericName: 'AI Assistant',
                    description: 'AI assistant for interviews and learning',
                    categories: ['Development', 'Education'],
                    icon: 'src/assets/logo.png',
                },
            },
        },
    ],
    plugins: [
        {
            name: '@electron-forge/plugin-auto-unpack-natives',
            config: {},
        },
        // Fuses are used to enable/disable various Electron functionality
        // at package time, before code signing the application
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
