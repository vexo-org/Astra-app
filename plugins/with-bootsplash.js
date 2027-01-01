const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withAndroidStyles,
  withDangerousMod,
  withMainActivity,
} = require('expo/config-plugins');

const variants = [
  {id: 'White', color: '#FFFFFFFF', enabled: false},
  {id: 'Tomato', color: '#FFFF6347', enabled: false},
  {id: 'Gray', color: '#FF9E9E9E', enabled: false},
  {id: 'Blue', color: '#FF2196F3', enabled: false},
  {id: 'Lavender', color: '#FFB2A4D4', enabled: false},
];

const setStyleItem = (style, name, value) => {
  style.item = Array.isArray(style.item) ? style.item : [];
  const existing = style.item.find(item => item?.$?.name === name);
  if (existing) {
    existing._ = value;
    return;
  }
  style.item.push({$: {name}, _: value});
};

const upsertStyle = (styles, name, parent, items = []) => {
  let style = styles.find(entry => entry?.$?.name === name);
  if (!style) {
    style = {$: {name}, item: []};
    styles.push(style);
  }
  if (parent) {
    style.$.parent = parent;
  }
  for (const [itemName, value] of items) {
    setStyleItem(style, itemName, value);
  }
};

const withLauncherManifest = config =>
  withAndroidManifest(config, manifestConfig => {
    const application = manifestConfig.modResults.manifest.application?.[0];
    if (!application) return manifestConfig;
    const mainActivity = application.activity?.find(
      activity => activity?.$?.['android:name'] === '.MainActivity',
    );
    if (mainActivity) {
      mainActivity.$['android:theme'] = '@style/BootTheme';
    }
    return manifestConfig;
  });

const withLauncherStyles = config =>
  withAndroidStyles(config, stylesConfig => {
    const styles = stylesConfig.modResults.resources.style || [];
    stylesConfig.modResults.resources.style = styles;
    upsertStyle(styles, 'BootTheme', 'BootTheme.White');
    upsertStyle(styles, 'BootTheme.Base', 'Theme.BootSplash.EdgeToEdge', [
      ['postBootSplashTheme', '@style/AppTheme'],
      ['bootSplashBackground', '@color/bootsplash_background'],
      ['android:windowBackground', '@drawable/veda_bootsplash_background'],
    ]);
    for (const variant of variants) {
      upsertStyle(styles, `BootTheme.${variant.id}`, 'BootTheme.Base', [
        ['bootSplashLogo', `@drawable/bootsplash_logo_${variant.id.toLowerCase()}`],
      ]);
    }
    return stylesConfig;
  });

const bootThemeMethod = `  private fun getBootTheme(): Int {
    val selectedIcon = getSharedPreferences("veda_launcher", MODE_PRIVATE)
      .getString("icon", null) ?: "white"
    return when (selectedIcon) {
      "tomato" -> R.style.BootTheme_Tomato
      "gray" -> R.style.BootTheme_Gray
      "blue" -> R.style.BootTheme_Blue
      "lavender" -> R.style.BootTheme_Lavender
      else -> R.style.BootTheme_White
    }
  }

`;

const enterAnimationCompleteMethod = `  override fun onEnterAnimationComplete() {
    super.onEnterAnimationComplete()
    AnimatedSplashHandoff.onEnterAnimationComplete(this)
  }

`;

const bootSplashInitialization = `val bootTheme = getBootTheme()
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
      splashScreen.setSplashScreenTheme(bootTheme)
    }
    if (!AnimatedSplashHandoff.install(this, bootTheme)) {
      RNBootSplash.init(this, bootTheme)
    }`;

const patchBootSplashInitialization = contents => {
  let updated = contents
    .replace(
      /RNBootSplash\.init\(this,\s*(?:R\.style\.BootTheme|getBootTheme\(\))\)/,
      bootSplashInitialization,
    )
    .replace(
      /RNBootSplash\.init\(this, bootTheme\)\r?\n    AnimatedSplashHandoff\.install\(this\)/,
      'if (!AnimatedSplashHandoff.install(this, bootTheme)) {\n      RNBootSplash.init(this, bootTheme)\n    }',
    )
    .replace(
      /(?<!  )RNBootSplash\.init\(this, bootTheme\)(?!\r?\n    \})/,
      'if (!AnimatedSplashHandoff.install(this, bootTheme)) {\n      RNBootSplash.init(this, bootTheme)\n    }',
    );
  // If no RNBootSplash.init() exists (e.g. react-native-bootsplash expo plugin not used),
  // add the bootsplash initialization after super.onCreate(null).
  if (!updated.includes('RNBootSplash.init') && !updated.includes('AnimatedSplashHandoff.install')) {
    updated = updated.replace(
      /super\.onCreate\(null\)\r?\n/,
      `super.onCreate(null)\n    ${bootSplashInitialization.trim()}\n    `,
    );
  }
  if (!updated.includes('override fun onEnterAnimationComplete()')) {
    updated = updated.replace(
      /  override fun onCreate\(savedInstanceState: Bundle\?\)/,
      match => `${enterAnimationCompleteMethod}${match}`,
    );
  }
  return updated;
};

const withLauncherMainActivity = config =>
  withMainActivity(config, activityConfig => {
    let contents = activityConfig.modResults.contents;
    if (!contents.includes('import com.zoontek.rnbootsplash.RNBootSplash')) {
      const nl = contents.includes('\r\n') ? '\r\n' : '\n';
      const lines = contents.split(nl);
      let lastImport = -1;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].startsWith('import ')) lastImport = i;
      }
      if (lastImport === -1) {
        contents = contents.replace(
          'class MainActivity',
          `import com.zoontek.rnbootsplash.RNBootSplash${nl}${nl}class MainActivity`
        );
      } else {
        lines.splice(lastImport + 1, 0, 'import com.zoontek.rnbootsplash.RNBootSplash');
        contents = lines.join(nl);
      }
    }
    if (!contents.includes('private fun getBootTheme()')) {
      contents = contents.replace(
        /class MainActivity\s*:\s*ReactActivity\(\)\s*\{\n/,
        match => `${match}${bootThemeMethod}`,
      );
    }
    activityConfig.modResults.contents = patchBootSplashInitialization(contents);
    return activityConfig;
  });

const ANDROID = 'http://schemas.android.com/apk/res/android';
const XML = '<?xml version="1.0" encoding="utf-8"?>\n';
const DRAW_DURATION_MS = 1100;

function createSplashVectorResources(svg, variants) {
  const paths = [...svg.matchAll(/<path\b([^>]*)>/g)].map(match => {
    const attrs = {};
    for (const attr of match[1].matchAll(/([\w-]+)="([^"]*)"/g)) attrs[attr[1]] = attr[2];
    return attrs;
  });
  if (paths.length < 3 || !paths.every(p => p.d)) {
    throw new Error('Unexpected Veda splash SVG geometry; review the converter before replacing the source.');
  }
  const [clip, ring, play] = paths;
  const files = {};
  files['drawable/veda_bootsplash_background.xml'] = `${XML}<layer-list xmlns:android="${ANDROID}">
  <item android:drawable="?attr/bootSplashBackground" />
  <item android:drawable="?attr/bootSplashLogo" android:gravity="center" />
</layer-list>\n`;
  const vector = (color, animated) => `${XML}<vector xmlns:android="${ANDROID}"
    android:width="288dp" android:height="288dp"
    android:viewportWidth="2473.92" android:viewportHeight="2473.92">
  <group android:translateX="377.96" android:translateY="610.96">
    <group>
      <clip-path android:pathData="${clip.d}" />
      <path android:name="ring" android:pathData="${ring.d}"
          android:fillColor="#00000000" android:strokeColor="${ring.stroke}"
          android:strokeWidth="${ring['stroke-width']}" android:trimPathEnd="1"
          android:strokeAlpha="${animated ? 0.4 : 1}" />
      ${animated ? `<path android:name="ring_draw" android:pathData="${ring.d}"
          android:fillColor="#00000000" android:strokeColor="${ring.stroke}"
          android:strokeWidth="${ring['stroke-width']}" android:trimPathEnd="0" />` : ''}
    </group>
    <path android:name="play" android:pathData="${play.d}"
        android:fillColor="${color}" />
  </group>
</vector>\n`;

  for (const variant of variants) {
    const id = variant.id.toLowerCase();
    files[`drawable/bootsplash_logo_${id}.xml`] = vector(variant.color, false);
    files[`drawable/bootsplash_motion_${id}.xml`] = vector(variant.color, true);
    files[`drawable/bootsplash_animated_${id}.xml`] = `${XML}<animated-vector xmlns:android="${ANDROID}"
    android:drawable="@drawable/bootsplash_motion_${id}">
  ${['ring_draw', 'ring'].map(name => `<target android:name="${name}" android:animation="@animator/bootsplash_${name}" />`).join('\n  ')}
</animated-vector>\n`;
  }
  for (const [name, property, from, to, delay, duration, interpolator] of [
    ['ring_draw', 'trimPathEnd', 0, 1, 0, DRAW_DURATION_MS, 'fast_out_slow_in'],
    ['ring', 'strokeAlpha', 0.4, 1, 700, 400, 'decelerate_cubic'],
  ]) {
    files[`animator/bootsplash_${name}.xml`] = `${XML}<objectAnimator xmlns:android="${ANDROID}"
    android:propertyName="${property}" android:valueFrom="${from}" android:valueTo="${to}"
    android:valueType="floatType" android:startOffset="${delay}" android:duration="${duration}"
    android:interpolator="@android:interpolator/${interpolator}" />\n`;
  }
  files['values-v31/veda_splash.xml'] = `${XML}<resources>
${variants.map(variant => `  <style name="BootTheme.${variant.id}" parent="BootTheme.Base">
    <item name="bootSplashLogo">@drawable/bootsplash_logo_${variant.id.toLowerCase()}</item>
    <item name="android:windowSplashScreenAnimatedIcon">@drawable/bootsplash_motion_${variant.id.toLowerCase()}</item>
  </style>`).join('\n')}
</resources>\n`;
  return files;
}

function writeSplashVectorResources(projectRoot, resRoot, variants) {
  const svg = fs.readFileSync(path.join(projectRoot, 'assets/bootsplash/veda_circle.svg'), 'utf8');
  const files = createSplashVectorResources(svg, variants);
  for (const [relative, contents] of Object.entries(files)) {
    const target = path.join(resRoot, relative);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, contents);
  }
  for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
    for (const variant of variants) {
      const old = path.join(resRoot, `drawable-${density}`, `bootsplash_logo_${variant.id.toLowerCase()}.png`);
      if (fs.existsSync(old)) fs.unlinkSync(old);
    }
  }
  const animatorDir = path.join(resRoot, 'animator');
  if (fs.existsSync(animatorDir)) {
    for (const name of fs.readdirSync(animatorDir)) {
      if (!/^bootsplash_.*\.xml$/.test(name)) continue;
      if (files[`animator/${name}`] !== undefined) continue;
      fs.unlinkSync(path.join(animatorDir, name));
    }
  }
}

const patchGeneratedBootSplashFiles = (projectRoot, packageName) => {
  const mainActivityPath = path.join(
    projectRoot, 'android', 'app', 'src', 'main', 'java',
    ...packageName.split('.'), 'MainActivity.kt',
  );
  const mainActivity = patchBootSplashInitialization(fs.readFileSync(mainActivityPath, 'utf8'));
  fs.writeFileSync(mainActivityPath, mainActivity, 'utf8');
};

const withLauncherResources = config =>
  withDangerousMod(config, ['android', async modConfig => {
    const projectRoot = modConfig.modRequest.projectRoot;
    const resRoot = path.join(projectRoot, 'android', 'app', 'src', 'main', 'res');
    writeSplashVectorResources(projectRoot, resRoot, variants);
    patchGeneratedBootSplashFiles(
      projectRoot, modConfig.android?.package || 'app.veda.mobile',
    );
    return modConfig;
  }]);

module.exports = function withBootsplash(config) {
  config = withLauncherManifest(config);
  config = withLauncherStyles(config);
  config = withLauncherMainActivity(config);
  return withLauncherResources(config);
};

module.exports.writeSplashVectorResources = writeSplashVectorResources;
