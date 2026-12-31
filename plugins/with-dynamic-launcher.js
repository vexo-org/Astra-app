const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod, withProjectBuildGradle } = require('expo/config-plugins');

const variants = [
  {id: 'White', color: '#FFFFFFFF', enabled: true},
  {id: 'Tomato', color: '#FFFF6347', enabled: false},
  {id: 'Gray', color: '#FF9E9E9E', enabled: false},
  {id: 'Blue', color: '#FF2196F3', enabled: false},
  {id: 'Lavender', color: '#FFB2A4D4', enabled: false},
];

const createAlias = (variant) => ({
  $: {
    'android:name': `.Launcher${variant.id}`,
    'android:enabled': String(variant.enabled),
    'android:exported': 'true',
    'android:icon': `@drawable/ic_launcher_${variant.id.toLowerCase()}`,
    'android:roundIcon': `@drawable/ic_launcher_${variant.id.toLowerCase()}`,
    'android:targetActivity': '.MainActivity',
  },
  'intent-filter': [
    {
      action: [{$: {'android:name': 'android.intent.action.MAIN'}}],
      category: [
        {$: {'android:name': 'android.intent.category.LAUNCHER'}},
        {$: {'android:name': 'android.intent.category.LEANBACK_LAUNCHER'}},
      ],
    },
  ],
});

const withLauncherManifest = (config) => withAndroidManifest(config, (manifestConfig) => {
  const application = manifestConfig.modResults.manifest.application?.[0];
  if (!application) return manifestConfig;
  const mainActivity = application.activity?.find(
    (a) => a?.$?.['android:name'] === '.MainActivity',
  );
  if (mainActivity) {
    mainActivity['intent-filter'] = (mainActivity['intent-filter'] || []).filter(
      (f) => !f.action?.some((a) => a?.$?.['android:name'] === 'android.intent.action.MAIN'),
    );
  }
  application['activity-alias'] = [
    createAlias(variants[0]),
    ...variants.slice(1).map(createAlias),
  ];
  return manifestConfig;
});

const writeLauncherResources = (resRoot) => {
  const drawable = path.join(resRoot, 'drawable');
  const drawableV26 = path.join(resRoot, 'drawable-v26');
  fs.mkdirSync(drawable, {recursive: true});
  fs.mkdirSync(drawableV26, {recursive: true});

  for (const variant of variants) {
    const id = variant.id.toLowerCase();
    fs.writeFileSync(
      path.join(drawable, `ic_launcher_foreground_${id}.xml`),
      `<inset xmlns:android="http://schemas.android.com/apk/res/android"\nandroid:inset="3%">\n<bitmap\nandroid:gravity="fill"\nandroid:src="@mipmap/ic_launcher_foreground"\nandroid:tint="${variant.color}"\nandroid:tintMode="src_in" />\n</inset>\n`,
    );
    fs.writeFileSync(
      path.join(drawableV26, `ic_launcher_${id}.xml`),
      `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n<background android:drawable="@color/iconBackground" />\n<foreground android:drawable="@drawable/ic_launcher_foreground_${id}" />\n</adaptive-icon>\n`,
    );
  }

  // Ensure bootsplash_background color exists for BootTheme.
  const valuesDir = path.join(resRoot, 'values');
  fs.mkdirSync(valuesDir, {recursive: true});
  const colorsPath = path.join(valuesDir, 'colors.xml');
  let colorsContent = '';
  if (fs.existsSync(colorsPath)) {
    colorsContent = fs.readFileSync(colorsPath, 'utf8');
  }
  if (!colorsContent.includes('bootsplash_background')) {
    colorsContent = colorsContent.replace(
      '</resources>',
      '  <color name="bootsplash_background">#000000</color>\n</resources>',
    );
    fs.writeFileSync(colorsPath, colorsContent);
  }
};

const withLauncherPackage = (config) => withDangerousMod(config, ['android', async (modConfig) => {
  const projectRoot = modConfig.modRequest.projectRoot;
  const javaDir = path.join(projectRoot, 'android', 'app', 'src', 'main', 'java', 'app', 'veda', 'mobile');
  const resRoot = path.join(projectRoot, 'android', 'app', 'src', 'main', 'res');
  const pluginDir = path.join(projectRoot, 'plugins');

  // Copy custom Kotlin files (prebuild wipes them)
  fs.copyFileSync(
    path.join(pluginDir, 'LauncherIconModule.kt'),
    path.join(javaDir, 'LauncherIconModule.kt'),
  );
  fs.copyFileSync(
    path.join(pluginDir, 'LauncherIconPackage.kt'),
    path.join(javaDir, 'LauncherIconPackage.kt'),
  );
  fs.copyFileSync(
    path.join(pluginDir, 'VideoDecoderModule.kt'),
    path.join(javaDir, 'VideoDecoderModule.kt'),
  );
  fs.copyFileSync(
    path.join(pluginDir, 'VideoDecoderPackage.kt'),
    path.join(javaDir, 'VideoDecoderPackage.kt'),
  );
  fs.copyFileSync(
    path.join(pluginDir, 'AnimatedSplashHandoff.kt'),
    path.join(javaDir, 'AnimatedSplashHandoff.kt'),
  );
  // Copy proxy/ByeDPI/WARP native modules from plugins backup (prebuild wipes them)
  for (const kt of ['DohModule.kt', 'ByeDpiModule.kt', 'WarpModule.kt', 'DohOkHttpFactory.kt', 'CommonProxyServer.kt', 'CommonProxyService.kt', 'ByeDpiRunner.kt', 'WarpRunner.kt', 'Nat64Dns.kt', 'VedaLog.kt', 'NativeBinaryLocator.kt']) {
    const src = path.join(pluginDir, kt);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(javaDir, kt));
  }
  // Copy native .so binaries (jniLibs) for ByeDPI/WARP
  const jniLibsSrc = path.join(pluginDir, 'jniLibs');
  const jniLibsDst = path.join(projectRoot, 'android', 'app', 'src', 'main', 'jniLibs');
  if (fs.existsSync(jniLibsSrc)) {
    const copyDir = (src, dst) => {
      fs.mkdirSync(dst, { recursive: true });
      for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const s = path.join(src, entry.name);
        const d = path.join(dst, entry.name);
        if (entry.isDirectory()) copyDir(s, d);
        else fs.copyFileSync(s, d);
      }
    };
    copyDir(jniLibsSrc, jniLibsDst);
  }

  // Copy colored launcher icons to all mipmap density folders
  const mipmapFolders = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
  const iconColors = ['white', 'tomato', 'gray', 'blue', 'lavender'];
  for (const folder of mipmapFolders) {
    const folderPath = path.join(resRoot, folder);
    fs.mkdirSync(folderPath, {recursive: true});
    for (const color of iconColors) {
      fs.copyFileSync(
        path.join(projectRoot, 'assets', `icon_${color}.png`),
        path.join(folderPath, `ic_launcher_${color}.png`),
      );
    }
  }

  // Inject packages into MainApplication.kt
  const mainApplicationPath = path.join(javaDir, 'MainApplication.kt');
  let contents = fs.readFileSync(mainApplicationPath, 'utf8');
  for (const pkgName of ['AnimatedSplashPackage', 'LauncherIconPackage', 'VideoDecoderPackage', 'ByeDpiPackage', 'DohPackage', 'WarpPackage']) {
    const importStmt = `import app.veda.mobile.${pkgName}`;
    if (!contents.includes(importStmt)) {
      contents = contents.replace(
        /import expo.modules.ExpoReactHostFactory/,
        `${importStmt}\nimport expo.modules.ExpoReactHostFactory`
      );
    }
    const addStmt = `add(${pkgName}())`;
    if (!contents.includes(addStmt)) {
      contents = contents.replace(
        '// add(MyReactNativePackage())',
        `${addStmt}\n          // add(MyReactNativePackage())`
      );
    }
  }
  fs.writeFileSync(mainApplicationPath, contents, 'utf8');

  return modConfig;
}]);

const withMedia3Alignment = (config) => withProjectBuildGradle(config, cfg => {
  let contents = cfg.modResults.contents;
  const marker = '// Vega: align Media3 with react-native-video decoder.';
  if (!contents.includes(marker)) {
    contents += `
${marker}
allprojects {
    configurations.configureEach {
        resolutionStrategy.eachDependency { details ->
            if (details.requested.group == 'androidx.media3') {
                details.useVersion '1.8.0'
                details.because 'react-native-video decoder requires Media3 1.8 API'
            }
        }
    }
}
`;
  }
  cfg.modResults.contents = contents;
  return cfg;
});

const withProxyDependencies = (config) => withDangerousMod(config, ['android', async (modConfig) => {
  const buildGradlePath = path.join(modConfig.modRequest.projectRoot, 'android', 'app', 'build.gradle');
  let contents = fs.readFileSync(buildGradlePath, 'utf8');
  const marker = '// Veda proxy dependencies';
  if (!contents.includes(marker)) {
    const deps = `
// Veda proxy dependencies
    implementation 'androidx.webkit:webkit:1.11.0'
    implementation 'androidx.core:core-ktx:1.13.1'
    implementation 'com.squareup.okhttp3:okhttp:4.12.0'
    implementation 'com.squareup.okio:okio:3.9.0'
    implementation 'com.squareup.okhttp3:okhttp-dnsoverhttps:4.12.0'
`;
    contents = contents.replace(
      '// The version of react-native is set by the React Native Gradle Plugin',
      `${deps}// The version of react-native is set by the React Native Gradle Plugin`
    );
  }
  fs.writeFileSync(buildGradlePath, contents, 'utf8');
  return modConfig;
}]);

module.exports = (config) => {
  config = withLauncherManifest(config);
  config = withMedia3Alignment(config);
  config = withLauncherPackage(config);
  config = withProxyDependencies(config);
  config = withDangerousMod(config, ['android', async (modConfig) => {
    const resRoot = path.join(modConfig.modRequest.projectRoot, 'android', 'app', 'src', 'main', 'res');
    writeLauncherResources(resRoot);
    return modConfig;
  }]);
  return config;
};
