# ASTRA

Android and Android TV app for streaming and casting media.

<<<<<<< HEAD
### Features
- Stream and download.
- Cast support: Google Cast/DLNA.
- Watchlist and on-device media library.
- Custom player overlay: seek, speed, skip intervals, fullscreen, PiP, and background playback.
- Provider plugins with custom source configuration.
=======
## Run

```bash
cd C:\Users\hp\Desktop\ASTRA
npm install
npx expo start --clear
```

Open the project with Expo Go or a development build. Native video background playback and Picture-in-Picture require a development build because the `expo-video` config plugin is enabled.


## Implemented in this revision

- Expo Router app shell with Home, Search, Library, Downloads, Settings, Details, and Player routes.
- Persistent on-device library, watchlist, progress, downloads, settings, and provider configurations using AsyncStorage.
>>>>>>> 332448435c2ca50e7f55d645e1ce75f5b785e7d8
- Local video import through the system document picker.
- Phone and Android TV layouts with remote navigation.

___

## Download

[![Download Apk](https://custom-icon-badges.demolab.com/badge/-Download_From_Github-black?style=for-the-badge&logo=download&logoColor=white)](https://github.com/vexo-org/Astra-app/releases/latest)

## Stack
<p align="left">

[![React-Native](https://custom-icon-badges.demolab.com/badge/-React_Native-287aad?style=for-the-badge&logo=react&logoColor=white)](https://reactnative.dev/)
[![TypeScript](https://custom-icon-badges.demolab.com/badge/Typescript-3078C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Expo](https://custom-icon-badges.demolab.com/badge/Expo-000000?style=for-the-badge&logo=expo&logoColor=white)](https://docs.expo.dev/)
[![Expo-Router](https://custom-icon-badges.demolab.com/badge/Expo_Router-black?style=for-the-badge&logo=expo&logoColor=white)](https://docs.expo.dev/router/introduction/)
[![React-Native-Video](https://custom-icon-badges.demolab.com/badge/React_native_video-38d9c9?style=for-the-badge&logo=video&logoColor=white)](https://thewidlarzgroup.github.io/react-native-video/)
[![AsyncStorage](https://custom-icon-badges.demolab.com/badge/Async_Storage-yellow?style=for-the-badge&logo=zap&logoColor=white)](https://github.com/react-native-async-storage/async-storage)
[![React-Native-Google-Cast](https://custom-icon-badges.demolab.com/badge/Google_Cast-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://github.com/react-native-google-cast/react-native-google-cast)

</p>

## Build and Dev
0. Set-up the React Native / Expo environment if you haven't already. [Guide](https://docs.expo.dev/get-started/set-up-your-environment/)

1. clone
     ```bash
     git clone https://github.com/vexo-org/Astra-app.git
     ```
     ```
     cd Astra-app
     ```
2. Install
     ```
     npm install
     ```
3. Prebuild
   ```
    npx expo prebuild -p android --clean
   ```
5. Run
Dev
     ```
     npm run android
     ```
Android TV
     ```
     npm run android:tv
     ```
Build apk/aab
https://docs.expo.dev/build/introduction/

---

> [!IMPORTANT]
> ASTRA does not host, store, or provide any media content. It is not affiliated with or connected to any external providers or extensions. All content accessed through the app is managed and sourced directly by the user via third-party tools or integrations. ASTRA has no control over it.

## Leave a star if this was helpful

<a href="https://www.star-history.com/?repos=vexo-org%2FAstra-app&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=vexo-org/Astra-app&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=vexo-org/Astra-app&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=vexo-org/Astra-app&type=date&legend=top-left" />
 </picture>
</a>