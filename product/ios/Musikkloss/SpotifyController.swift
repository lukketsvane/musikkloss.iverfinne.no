//
//  SpotifyController.swift
//  Musikkloss
//
//  Thin wrapper around the Spotify iOS SDK's App Remote: authorizes against
//  the Spotify app on the same phone, keeps the connection alive, mirrors
//  play/pause state (so "toggle" knows which way to flip), and translates
//  cube events into player calls. All Spotify SDK surface lives in this file.
//
//  Requires SpotifyiOS.xcframework (v3.x) and a client ID — see the README.
//

import Combine
import Foundation
import SpotifyiOS

final class SpotifyController: NSObject, ObservableObject {
    // From your app at developer.spotify.com/dashboard — the redirect URL
    // must also be registered there and as a URL scheme in Info.plist.
    private static let clientID = "DIN_SPOTIFY_CLIENT_ID"
    private static let redirectURL = URL(string: "musikkloss://spotify-callback")!

    enum State: Equatable {
        case disconnected
        case authorizing
        case connected
        case failed(String)
    }

    @Published private(set) var state: State = .disconnected
    @Published private(set) var isPaused = true
    @Published private(set) var nowPlaying = ""

    private lazy var appRemote: SPTAppRemote = {
        let configuration = SPTConfiguration(clientID: Self.clientID, redirectURL: Self.redirectURL)
        let remote = SPTAppRemote(configuration: configuration, logLevel: .error)
        remote.delegate = self
        return remote
    }()

    /// Kick off auth: wakes the Spotify app, which bounces back to us with a
    /// token via the redirect URL (handled in `handle(callback:)`).
    func connect() {
        state = .authorizing
        // empty URI = don't force-start anything, just authorize and resume
        appRemote.authorizeAndPlayURI("")
    }

    func disconnect() {
        if appRemote.isConnected { appRemote.disconnect() }
        state = .disconnected
    }

    /// Call from the app's `onOpenURL` with the redirect the Spotify app sends back.
    func handle(callback url: URL) {
        let parameters = appRemote.authorizationParameters(from: url)
        if let token = parameters?[SPTAppRemoteAccessTokenKey] {
            appRemote.connectionParameters.accessToken = token
            appRemote.connect()
        } else if let error = parameters?[SPTAppRemoteErrorDescriptionKey] {
            state = .failed(error)
        }
    }

    /// The cube's whole vocabulary, mapped onto the player. Mirrors the
    /// website's demo: turn right = play, turn left / tip forward = next,
    /// tip back = previous, tap = toggle, balance = shuffle.
    func handle(event: CubeEvent) {
        guard appRemote.isConnected, let player = appRemote.playerAPI else { return }
        switch event {
        case .play: player.resume(nil)
        case .next: player.skip(toNext: nil)
        case .prev: player.skip(toPrevious: nil)
        case .toggle: isPaused ? player.resume(nil) : player.pause(nil)
        case .shuffleOn: player.setShuffle(true, callback: nil)
        case .shuffleOff: player.setShuffle(false, callback: nil)
        }
    }
}

extension SpotifyController: SPTAppRemoteDelegate {
    func appRemoteDidEstablishConnection(_ appRemote: SPTAppRemote) {
        state = .connected
        appRemote.playerAPI?.delegate = self
        appRemote.playerAPI?.subscribe(toPlayerState: nil)
    }

    func appRemote(_ appRemote: SPTAppRemote, didFailConnectionAttemptWithError error: Error?) {
        state = .failed(error?.localizedDescription ?? "fekk ikkje kontakt med Spotify")
    }

    func appRemote(_ appRemote: SPTAppRemote, didDisconnectWithError error: Error?) {
        state = .disconnected
    }
}

extension SpotifyController: SPTAppRemotePlayerStateDelegate {
    func playerStateDidChange(_ playerState: SPTAppRemotePlayerState) {
        isPaused = playerState.isPaused
        nowPlaying = "\(playerState.track.name) — \(playerState.track.artist.name)"
    }
}
