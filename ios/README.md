# SMACZKI for iOS — native app source

This folder contains the SwiftUI/WebKit starting point for the native iPhone app.

## What it does
- Opens the official SMACZKI website in a native iOS shell.
- Uses the same website content and public experience.
- Keeps navigation inside the app for the SMACZKI domain and opens external links in Safari.

## Build in Xcode
1. On a Mac, install the current Xcode.
2. Create a new iOS App project named SMACZKI, interface SwiftUI, language Swift.
3. Set a unique bundle identifier owned by the publisher.
4. Replace the generated app entry point and ContentView.swift with the Swift source in this folder.
5. Add the provided Info.plist values to the target's Info settings; retain Xcode's generated signing settings.
6. Export the SMACZKI logo as a 1024×1024 PNG without transparency and add it to Assets.xcassets as AppIcon.
7. Select the owner's Apple Team under Signing & Capabilities and build on a simulator/device.
8. For distribution, enroll in Apple Developer Program, create the App Store Connect app record, archive and upload from Xcode, then distribute through TestFlight and/or App Store review.

## Required before release
- The account owner must select their Apple Developer Team and confirm the bundle identifier.
- Apple signing, provisioning, App Store Connect metadata, privacy answers, screenshots and review are not automated by this source folder.
- No signing certificates, private keys or Apple account credentials are stored here.

The iPhone home-screen web app is supported directly by the website and does not require this native build.