//
//  ContentView.swift
//  Musikkloss
//
//  A status panel, nothing more — the product's whole point is that you never
//  look at a screen. Shows whether the cube and Spotify are connected, what's
//  playing, and the last gesture, so you can verify the chain end to end.
//

import SwiftUI

struct ContentView: View {
    @ObservedObject var cube: CubeLink
    @ObservedObject var spotify: SpotifyController

    var body: some View {
        VStack(alignment: .leading, spacing: 28) {
            Text("musikkloss")
                .font(.system(.largeTitle, design: .serif))

            row(label: "Kloss", value: cubeStatus, ok: isCubeConnected)
            row(label: "Spotify", value: spotifyStatus, ok: spotify.state == .connected)

            if !spotify.nowPlaying.isEmpty {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Spelar no").font(.caption).foregroundStyle(.secondary)
                    Text(spotify.nowPlaying).font(.body)
                }
            }

            if let event = cube.lastEvent {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Siste gest").font(.caption).foregroundStyle(.secondary)
                    Text(describe(event)).font(.body)
                }
            }

            Spacer()

            if spotify.state != .connected {
                Button("Kopla til Spotify") { spotify.connect() }
                    .buttonStyle(.borderedProminent)
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var isCubeConnected: Bool {
        if case .connected = cube.state { return true }
        return false
    }

    private var cubeStatus: String {
        switch cube.state {
        case .bluetoothOff: return "Bluetooth er av"
        case .scanning: return "leitar…"
        case .connecting(let name): return "koplar til \(name)…"
        case .connected(let name): return name
        }
    }

    private var spotifyStatus: String {
        switch spotify.state {
        case .disconnected: return "ikkje tilkopla"
        case .authorizing: return "autoriserer…"
        case .connected: return spotify.isPaused ? "pause" : "spelar"
        case .failed(let why): return why
        }
    }

    private func describe(_ event: CubeEvent) -> String {
        switch event {
        case .play: return "vri høgre — spel"
        case .next: return "hopp vidare"
        case .prev: return "førre spor"
        case .toggle: return "trykk — pause/spel"
        case .shuffleOn: return "balanse — shuffle på"
        case .shuffleOff: return "balanse — shuffle av"
        }
    }

    private func row(label: String, value: String, ok: Bool) -> some View {
        HStack(spacing: 10) {
            Circle().fill(ok ? .green : .orange).frame(width: 9, height: 9)
            Text(label).fontWeight(.semibold)
            Text(value).foregroundStyle(.secondary)
        }
    }
}
