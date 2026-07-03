//
//  MusikklossApp.swift
//  Musikkloss
//
//  Glue: one CubeLink (BLE), one SpotifyController, and a pipe between them.
//  The cube publishes gesture events; Spotify consumes them. That's the app.
//

import Combine
import SwiftUI

@main
struct MusikklossApp: App {
    @StateObject private var cube = CubeLink()
    @StateObject private var spotify = SpotifyController()
    @State private var pipe: AnyCancellable?

    var body: some Scene {
        WindowGroup {
            ContentView(cube: cube, spotify: spotify)
                .onAppear {
                    pipe = cube.events.sink { spotify.handle(event: $0) }
                }
                // Spotify bounces back here after authorization
                .onOpenURL { spotify.handle(callback: $0) }
        }
    }
}
