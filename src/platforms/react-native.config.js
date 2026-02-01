export const reactNativeConfig = {
    name: 'React Native',
    icons: [
        // iOS App Icons
        { name: 'ios/AppIcon-20x20@2x.png', width: 40, height: 40 },
        { name: 'ios/AppIcon-20x20@3x.png', width: 60, height: 60 },
        { name: 'ios/AppIcon-29x29@1x.png', width: 29, height: 29 },
        { name: 'ios/AppIcon-29x29@2x.png', width: 58, height: 58 },
        { name: 'ios/AppIcon-29x29@3x.png', width: 87, height: 87 },
        { name: 'ios/AppIcon-40x40@2x.png', width: 80, height: 80 },
        { name: 'ios/AppIcon-40x40@3x.png', width: 120, height: 120 },
        { name: 'ios/AppIcon-60x60@2x.png', width: 120, height: 120 },
        { name: 'ios/AppIcon-60x60@3x.png', width: 180, height: 180 },
        { name: 'ios/AppIcon-76x76@1x.png', width: 76, height: 76 },
        { name: 'ios/AppIcon-76x76@2x.png', width: 152, height: 152 },
        { name: 'ios/AppIcon-83.5x83.5@2x.png', width: 167, height: 167 },
        { name: 'ios/AppIcon-1024x1024@1x.png', width: 1024, height: 1024 },

        // Android Icons
        { name: 'android/mipmap-mdpi/ic_launcher.png', width: 48, height: 48 },
        { name: 'android/mipmap-hdpi/ic_launcher.png', width: 72, height: 72 },
        { name: 'android/mipmap-xhdpi/ic_launcher.png', width: 96, height: 96 },
        { name: 'android/mipmap-xxhdpi/ic_launcher.png', width: 144, height: 144 },
        { name: 'android/mipmap-xxxhdpi/ic_launcher.png', width: 192, height: 192 }
    ],
    outputDir: 'native',
    integration: {
        ios: 'ios/Project/Images.xcassets/AppIcon.appiconset',
        android: 'android/app/src/main/res'
    }
};
