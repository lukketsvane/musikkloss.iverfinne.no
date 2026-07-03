//
//  CubeLink.swift
//  Musikkloss
//
//  BLE central for the cube. The micro:bit firmware exposes the standard
//  Nordic UART service and writes one gesture event per line on its TX
//  characteristic; this class scans, connects, subscribes, splits the byte
//  stream on newlines and republishes each event to the app. Reconnects by
//  itself if the cube goes out of range or reboots.
//

import Combine
import CoreBluetooth
import Foundation

enum CubeEvent: String {
    case play
    case next
    case prev
    case toggle
    case shuffleOn = "shuffle:on"
    case shuffleOff = "shuffle:off"
}

final class CubeLink: NSObject, ObservableObject {
    enum State: Equatable {
        case bluetoothOff
        case scanning
        case connecting(name: String)
        case connected(name: String)
    }

    @Published private(set) var state: State = .scanning
    @Published private(set) var lastEvent: CubeEvent?

    /// Fires once per parsed gesture line, in arrival order.
    let events = PassthroughSubject<CubeEvent, Never>()

    // Nordic UART Service, as started by `bluetooth.startUartService()` in the
    // firmware. TX is the micro:bit -> phone notify characteristic.
    private static let uartService = CBUUID(string: "6E400001-B5A3-F393-E0A9-E50E24DCCA9E")
    private static let uartTX = CBUUID(string: "6E400003-B5A3-F393-E0A9-E50E24DCCA9E")

    private var central: CBCentralManager!
    private var cube: CBPeripheral?
    private var buffer = Data()

    override init() {
        super.init()
        central = CBCentralManager(delegate: self, queue: .main)
    }

    private func startScan() {
        state = .scanning
        // The UART service is in the advertisement, so scanning can filter on
        // it directly — no need to enumerate every BLE device in the room.
        central.scanForPeripherals(withServices: [Self.uartService])
    }

    private func handleLine(_ line: String) {
        guard let event = CubeEvent(rawValue: line.trimmingCharacters(in: .whitespacesAndNewlines)),
              !line.isEmpty
        else { return }
        lastEvent = event
        events.send(event)
    }
}

extension CubeLink: CBCentralManagerDelegate {
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        switch central.state {
        case .poweredOn:
            startScan()
        default:
            state = .bluetoothOff
        }
    }

    func centralManager(
        _ central: CBCentralManager,
        didDiscover peripheral: CBPeripheral,
        advertisementData: [String: Any],
        rssi RSSI: NSNumber
    ) {
        // micro:bits advertise as "BBC micro:bit [xxxxx]"
        let name = peripheral.name ?? "musikkloss"
        cube = peripheral
        state = .connecting(name: name)
        central.stopScan()
        central.connect(peripheral)
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        state = .connected(name: peripheral.name ?? "musikkloss")
        buffer.removeAll()
        peripheral.delegate = self
        peripheral.discoverServices([Self.uartService])
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        cube = nil
        startScan()
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        cube = nil
        startScan()
    }
}

extension CubeLink: CBPeripheralDelegate {
    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard let service = peripheral.services?.first(where: { $0.uuid == Self.uartService }) else { return }
        peripheral.discoverCharacteristics([Self.uartTX], for: service)
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard let tx = service.characteristics?.first(where: { $0.uuid == Self.uartTX }) else { return }
        peripheral.setNotifyValue(true, for: tx)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard let chunk = characteristic.value else { return }
        buffer.append(chunk)
        // events are newline-terminated; BLE may split or coalesce packets,
        // so assemble lines from the stream rather than trusting packet edges
        while let nl = buffer.firstIndex(of: UInt8(ascii: "\n")) {
            let line = String(decoding: buffer[buffer.startIndex ..< nl], as: UTF8.self)
            buffer.removeSubrange(buffer.startIndex ... nl)
            handleLine(line)
        }
    }
}
