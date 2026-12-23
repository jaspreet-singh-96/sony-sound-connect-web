# Sony Bluetooth ANC & Ambient Sound Protocol Notes (WF-1000XM5)

Protocol specification for controlling Noise Canceling (ANC) and Ambient Sound Mode (ASM) over Classic Bluetooth RFCOMM/SPP and BLE GATT on Sony WF-1000XM5 (and compatible V2 devices).

---

## 1. Bluetooth Transport & UUIDs

### 1.1 Classic Bluetooth RFCOMM / SPP Service UUIDs

Classic Bluetooth RFCOMM control sockets connect to one of two SPP Service Class UUIDs depending on protocol generation:

| Protocol Version | Table Set | RFCOMM / SPP Service UUID |
| :--- | :--- | :--- |
| **V2 (Table Set 2)** | `TABLE_SET_2` | `956C7B26-D49A-4BA8-B03F-B17D393CB6E2` |
| **V1 (Table Set 1)** | `TABLE_SET_1` | `96CC203E-5068-46ad-B32D-E316F5E069BA` |

> **WF-1000XM5 Note:** WF-1000XM5 is a V2 device and uses **Table Set 2** (`956C7B26-D49A-4BA8-B03F-B17D393CB6E2`) over Classic Bluetooth RFCOMM/SPP. On macOS, open an RFCOMM channel (or Web Serial port) for this SDP service UUID.

### 1.2 Protocol Version Selection (`TABLE_SET_1` vs `TABLE_SET_2`)

Selection is driven by SDP UUID discovery:

1. Check for the **V2 UUID** (`956C7B26-D49A-4BA8-B03F-B17D393CB6E2`) first, then fall back to **V1** (`96CC203E-5068-46ad-B32D-E316F5E069BA`).
2. Use the matching command table set (`TABLE_SET_2` for V2, `TABLE_SET_1` for V1).

### 1.3 BLE GATT Service & Characteristic UUIDs (LE Audio / BLE Control)

For BLE GATT control instead of Classic RFCOMM, V2 devices expose the following GATT UUIDs:

| Role | UUID |
| :--- | :--- |
| **GATT Service** | `5b833e20-6bc7-4802-8e9a-723ceca4bd8f` |
| **Write (Host → Earphones)** | `5b833c60-6bc7-4802-8e9a-723ceca4bd8f` |
| **Notify (Earphones → Host)** | `5b833c61-6bc7-4802-8e9a-723ceca4bd8f` |

*(For a macOS desktop/browser utility, Classic Bluetooth RFCOMM/SPP on `956C7B26-D49A-4BA8-B03F-B17D393CB6E2` is the primary and most reliable control channel whenever the earphones are connected for audio.)*

---

## 2. Packet Framing & Transport Layer

### 2.1 Frame Wire Layout

```text
+-------+----------------------------------------------------------------------+-------+
| 0x3E  | ESCAPE( DataType | SeqNo | PayloadLen (4B BE) | Payload | Checksum ) | 0x3C  |
+-------+----------------------------------------------------------------------+-------+
  Start                          Escaped Inner Frame                              End
```

| Field | Size | Details |
| :--- | :--- | :--- |
| **Start Marker** | 1 byte | `0x3E` (`'>'`, decimal `62`) |
| **DataType** | 1 byte | Transport frame type (see §2.2) |
| **Sequence Number** | 1 byte | `0x00` or `0x01`, toggled per acknowledged packet |
| **Payload Length** | 4 bytes | **Big-Endian** 32-bit unsigned integer |
| **Payload** | $N$ bytes | Command opcode + command parameters (empty for `ACK`) |
| **Checksum** | 1 byte | `sum(DataType, SeqNo, PayloadLen[0..3], Payload[0..N-1]) & 0xFF` |
| **End Marker** | 1 byte | `0x3C` (`'<'`, decimal `60`) |

> **Important:** Compute the checksum over the **unescaped** bytes `[DataType, SeqNo, PayloadLen(4B), Payload...]`. Apply byte escaping to `[DataType .. Checksum]` **before** prepending `0x3E` and appending `0x3C`.

### 2.2 `DataType` Byte Constants

| Name | Hex | ACK Required | Usage |
| :--- | :---: | :---: | :--- |
| `DATA` | `0x00` | `true` | Generic data |
| `ACK` | `0x01` | `false` | Frame acknowledgement (0-byte payload) |
| `DATA_MDR` | `0x0C` | `true` | **Table 1 MDR commands** (`CONNECT_*`, `NCASM_*`, EQ, etc.) |
| `DATA_COMMON` | `0x0D` | `true` | Common commands |
| `DATA_MDR_NO2` | `0x0E` | `true` | **Table 2 MDR commands** (Peripheral, Voice Guidance, Safe Listening) |
| `SHOT_MDR` | `0x1C` | `false` | Unacknowledged Table 1 MDR command |
| `SHOT_MDR_NO2` | `0x1E` | `false` | Unacknowledged Table 2 MDR command |
| `LARGE_DATA_MDR` | `0x2C` | `true` | Large Table 1 MDR transfers |

> **Table Set vs Table Number:** Both V1 (`TABLE_SET_1`) and V2 (`TABLE_SET_2`) use `DATA_MDR` (`0x0C`) for Table 1 commands (including all `CONNECT_*` and `NCASM_*` commands) and `DATA_MDR_NO2` (`0x0E`) for Table 2 commands.

### 2.3 Byte Escaping & Unescaping Rules

| Original Byte | Escaped Sequence |
| :---: | :---: |
| `0x3C` (`'<'`, End) | `0x3D 0x2C` |
| `0x3D` (`'='`, Escape) | `0x3D 0x2D` |
| `0x3E` (`'>'`, Start) | `0x3D 0x2E` |

- **Unescaping:** When `0x3D` is encountered inside a frame, read the next byte `b` and emit `b | 0x10` (`0x2C | 0x10 = 0x3C`, `0x2D | 0x10 = 0x3D`, `0x2E | 0x10 = 0x3E`).

### 2.4 ACK Format, Sequence Number Toggling & Retries

- **ACK frames:**
  - **ACK with `seqNo = 0`:** `3E 01 00 00 00 00 00 01 3C`
  - **ACK with `seqNo = 1`:** `3E 01 01 00 00 00 00 02 3C`
- **Toggling rule (0 ↔ 1):**
  - **Sending:** Send a `DATA_MDR` frame with your current `txSeq` (starts at `0x00`). The earphones reply with an `ACK` whose `seqNo` is the **next expected sequence number** (`txSeq ^ 1`). When an `ACK` arrives with `ackSeq != txSeq`, adopt `txSeq = ackSeq` and mark the in-flight packet acknowledged.
  - **Receiving:** Incoming `DATA_MDR` frames from the earphones carry their own independent sequence number (`rxSeq`, also toggling `0` ↔ `1`). Whenever you receive a `DATA_MDR` packet with `seqNo = s`, you **must** reply with an `ACK` carrying `seqNo = s ^ 1` (i.e., `1 - s`), otherwise the earphones will retransmit and drop the connection.
- **Retransmission:** For standard `DATA_MDR` frames, wait ~`750 ms` for an ACK and retry up to `10` times before treating the link as dead.

---

## 3. Connection / Handshake Sequence

On connect, a standard initialization sequence runs over `DATA_MDR` (`0x0C`) using Table 1 `CONNECT_*` commands:

| Step | Command | Opcode | Payload | Response Opcode | Purpose |
| :---: | :--- | :---: | :--- | :---: | :--- |
| 1 | `CONNECT_GET_PROTOCOL_INFO` | `0x00` | `00 00` | `0x01` (`CONNECT_RET_PROTOCOL_INFO`) | Protocol version & capability flags |
| 2 | `CONNECT_GET_CAPABILITY_INFO` | `0x02` | `02 00` | `0x03` (`CONNECT_RET_CAPABILITY_INFO`) | Capability counter & unique ID |
| 3 | `CONNECT_GET_DEVICE_INFO` | `0x04` | `04 <DeviceInfoType>` | `0x05` (`CONNECT_RET_DEVICE_INFO`) | Model name, firmware version, series/color |
| 4 | `CONNECT_GET_SUPPORT_FUNCTION` | `0x06` | `06 00` | `0x07` (`CONNECT_RET_SUPPORT_FUNCTION`) | Lists supported functions (including which `NcAsm` mode the device supports) |
| 5 | `NCASM_GET_CAPABILITY` | `0x60` | `60 <NcAsmInquiredType>` | `0x61` (`NCASM_RET_CAPABILITY`) | Queries NC/ASM capability (max ambient sound steps, voice mode support) |

### Practical Requirement for a Personal Utility

- Sending `CONNECT_GET_PROTOCOL_INFO` (`00 00`) and `CONNECT_GET_SUPPORT_FUNCTION` (`06 00`) at connect time is recommended to confirm the exact `NcAsmInquiredType` advertised by your firmware (e.g., `0x17` vs `0x19`) and verify the link is alive.
- In practice, V2 earphones also respond to `NCASM_GET_PARAM` (`66 <inquiredType>`) and `NCASM_SET_PARAM` (`68 <inquiredType> ...`) immediately after RFCOMM connect, provided you pass the `NcAsmInquiredType` the firmware expects.

---

## 4. ANC & Ambient Sound (`NcAsm`) Commands

### 4.1 Command Opcodes (Table 1, `DataType.DATA_MDR = 0x0C`)

| Command Name | Opcode | Direction | Purpose |
| :--- | :---: | :---: | :--- |
| `NCASM_GET_CAPABILITY` | `0x60` | Host → Earphones | Query NC/ASM capability |
| `NCASM_RET_CAPABILITY` | `0x61` | Earphones → Host | Capability response |
| `NCASM_GET_STATUS` | `0x62` | Host → Earphones | Query whether NC/ASM is enabled/available |
| `NCASM_RET_STATUS` | `0x63` | Earphones → Host | Status response |
| `NCASM_SET_STATUS` | `0x64` | Host → Earphones | Set NC/ASM status (V2 only) |
| `NCASM_NTFY_STATUS` | `0x65` | Earphones → Host | Unsolicited status notification |
| `NCASM_GET_PARAM` | `0x66` | Host → Earphones | **Query current ANC / Ambient Sound state** |
| `NCASM_RET_PARAM` | `0x67` | Earphones → Host | **Current ANC / Ambient Sound state response** |
| `NCASM_SET_PARAM` | `0x68` | Host → Earphones | **Set ANC / Ambient Sound state** |
| `NCASM_NTFY_PARAM` | `0x69` | Earphones → Host | **Unsolicited state change notification** (e.g., earbud tap) |

### 4.2 V2 (Table Set 2) Enum Values

#### `NcAsmInquiredType`

| Name | Hex | Notes |
| :--- | :---: | :--- |
| `NC_ON_OFF` | `0x01` | NC on/off only |
| `NC_ON_OFF_AND_ASM_ON_OFF` | `0x11` | NC on/off + ASM on/off |
| `NC_MODE_SWITCH_AND_ASM_ON_OFF` | `0x12` | NC mode switch + ASM on/off |
| `NC_ON_OFF_AND_ASM_SEAMLESS` | `0x13` | NC on/off + 0–20 ASM slider |
| `NC_MODE_SWITCH_AND_ASM_SEAMLESS` | `0x14` | NC mode switch + 0–20 ASM slider |
| `MODE_NC_ASM_AUTO_NC_MODE_SWITCH_AND_ASM_SEAMLESS` | `0x15` | Auto NC + Dual/Single NC + ASM seamless |
| `MODE_NC_ASM_DUAL_SINGLE_NC_MODE_SWITCH_AND_ASM_SEAMLESS` | `0x16` | Dual/Single (Wind Noise Reduction) + ASM seamless |
| **`MODE_NC_ASM_DUAL_NC_MODE_SWITCH_AND_ASM_SEAMLESS`** | **`0x17`** | **Primary V2 mode for WF-1000XM5 (Dual NC + ASM seamless 0–20)** |
| `MODE_NC_NCSS_ASM_DUAL_NC_MODE_SWITCH_AND_ASM_SEAMLESS` | `0x18` | NC + NCSS + ASM seamless |
| `MODE_NC_ASM_DUAL_NC_MODE_SWITCH_AND_ASM_SEAMLESS_NA` | `0x19` | Same as `0x17` + **Noise Adaptive (Auto Ambient Sound)** fields |
| `ASM_ON_OFF` | `0x21` | ASM on/off only |
| `ASM_SEAMLESS` | `0x22` | ASM seamless only |
| `NC_AMB_TOGGLE` | `0x30` | Toggle mode |
| `NC_TEST_MODE` | `0x40` | Test mode |

#### Parameter Enums

- **`ValueChangeStatus`**:
  - `0x00` = `UNDER_CHANGING` (sent while dragging a UI slider)
  - `0x01` = `CHANGED` (final committed value — use this for discrete switches)
- **`NcAsmOnOffValue`** (master NC/ASM on/off):
  - `0x00` = `OFF` (both ANC and Ambient Sound OFF)
  - `0x01` = `ON` (either ANC or Ambient Sound is active, chosen by `NcAsmMode`)
- **`NcAsmMode`**:
  - `0x00` = `NC` (Noise Canceling)
  - `0x01` = `ASM` (Ambient Sound Mode)
- **`AmbientSoundMode`** (Focus on Voice / Voice Passthrough):
  - `0x00` = `NORMAL` (Voice Passthrough OFF)
  - `0x01` = `VOICE` (Focus on Voice / Voice Passthrough ON)
- **`NcValue`** (used in `0x12`, `0x14`, `0x15`, `0x16` — models with Wind Noise Reduction / Auto NC):
  - `0x00` = `OFF`
  - `0x01` = `ON_SINGLE` (Wind Noise Reduction)
  - `0x02` = `ON_DUAL` (Full Noise Canceling)
  - `0x03` = `AUTO`
  - `0x04` = `AUTO_SINGLE`
  - `0x05` = `AUTO_DUAL`
- **`NoiseAdaptiveSensitivity`** (used in `0x19` `..._NA`):
  - `0x00` = `STANDARD`
  - `0x01` = `HIGH`
  - `0x02` = `LOW`
- **Ambient Sound Level (`uint8`)**:
  - Unsigned 1-byte integer. On seamless models, the valid range is **`0x01`–`0x14` (1–20)** when ASM is active (`0x00` when NC is active or NC/ASM is OFF; exact step count is returned by `NCASM_RET_CAPABILITY` `0x61`).

#### High-Level Action Mapping

| High-Level Action | V1 `NcAsmEffect` | V2 `ValueChangeStatus` | V2 `NcAsmOnOffValue` |
| :--- | :---: | :---: | :---: |
| `UNDER_CHANGE` (slider drag) | `0x10` (`ADJUSTMENT_IN_PROGRESS`) | `0x00` (`UNDER_CHANGING`) | `0x01` (`ON`) |
| `CHANGED` (commit NC/ASM) | `0x11` (`ADJUSTMENT_COMPLETION`) | `0x01` (`CHANGED`) | `0x01` (`ON`) |
| `ON` | `0x01` (`ON`) | `0x01` (`CHANGED`) | `0x01` (`ON`) |
| `OFF` (turn NC & ASM off) | `0x00` (`OFF`) | `0x01` (`CHANGED`) | `0x00` (`OFF`) |

---

### 4.3 V2 Payload Byte Layouts (`GET` / `SET` / `RET` / `NTFY`)

#### Query Current State (`NCASM_GET_PARAM`, `0x66`) — 2 bytes
```text
Byte 0: 0x66 (Command.NCASM_GET_PARAM)
Byte 1: <NcAsmInquiredType> (e.g., 0x17 or 0x19)
```

#### Set / Return / Notify State (`0x68` / `0x67` / `0x69`)

All three (`NCASM_SET_PARAM` `0x68`, `NCASM_RET_PARAM` `0x67`, `NCASM_NTFY_PARAM` `0x69`) share the **exact same payload layout** after Byte 0:

1. **Type `0x17` (`MODE_NC_ASM_DUAL_NC_MODE_SWITCH_AND_ASM_SEAMLESS`) — 7 bytes:**
   ```text
   Byte 0: 0x68 (SET) | 0x67 (RET) | 0x69 (NTFY)
   Byte 1: 0x17 (NcAsmInquiredType)
   Byte 2: ValueChangeStatus (0x00 = UNDER_CHANGING, 0x01 = CHANGED)
   Byte 3: NcAsmOnOffValue   (0x00 = OFF, 0x01 = ON)
   Byte 4: NcAsmMode         (0x00 = NC, 0x01 = ASM)
   Byte 5: AmbientSoundMode  (0x00 = NORMAL, 0x01 = VOICE)
   Byte 6: asmLevel          (0x00..0x14, i.e., 0..20)
   ```

2. **Type `0x19` (`MODE_NC_ASM_DUAL_NC_MODE_SWITCH_AND_ASM_SEAMLESS_NA`) — 9 bytes:**
   ```text
   Byte 0..6: Same as 0x17 above (with Byte 1 = 0x19)
   Byte 7:    NoiseAdaptive On/Off (NcAsmOnOffValue: 0x00 = OFF, 0x01 = ON)
   Byte 8:    NoiseAdaptiveSensitivity (0x00 = STANDARD, 0x01 = HIGH, 0x02 = LOW)
   ```

3. **Type `0x16` (`DUAL_SINGLE`, Wind Noise Reduction) & `0x15` (`AUTO`) — 8 bytes:**
   ```text
   Byte 0: 0x68 (SET) | 0x67 (RET) | 0x69 (NTFY)
   Byte 1: 0x16 or 0x15
   Byte 2: ValueChangeStatus (0x00 / 0x01)
   Byte 3: NcAsmOnOffValue   (0x00 / 0x01)
   Byte 4: NcAsmMode         (0x00 = NC, 0x01 = ASM)
   Byte 5: NcValue           (0x00=OFF, 0x01=ON_SINGLE/WNR, 0x02=ON_DUAL, 0x03=AUTO, 0x04=AUTO_SINGLE, 0x05=AUTO_DUAL)
   Byte 6: AmbientSoundMode  (0x00 = NORMAL, 0x01 = VOICE)
   Byte 7: asmLevel          (0x00..0x14)
   ```

---

### 4.4 V1 (Table Set 1) vs V2 (Table Set 2) Differences

For reference (older V1 devices using UUID `96CC203E-5068-46ad-B32D-E316F5E069BA`), V1 `NCASM_SET_PARAM` uses an **8-byte** payload with different enum definitions:

```text
Byte 0: 0x68 (Command.NCASM_SET_PARAM)
Byte 1: NcAsmInquiredType (v1: 0x01=NC, 0x02=NC_AND_ASM, 0x03=ASM)
Byte 2: NcAsmEffect       (v1: 0x00=OFF, 0x01=ON, 0x10=ADJUSTMENT_IN_PROGRESS, 0x11=ADJUSTMENT_COMPLETION)
Byte 3: NcAsmSettingType  (v1: 0x00=ON_OFF, 0x01=LEVEL_ADJUSTMENT, 0x02=DUAL_SINGLE_OFF)
Byte 4: ncAsmAmount       (0x00=OFF, 0x01=SINGLE/ON, 0x02=DUAL)
Byte 5: AsmSettingType    (v1: 0x00=ON_OFF, 0x01=LEVEL_ADJUSTMENT)
Byte 6: AsmId             (v1: 0x00=NORMAL, 0x01=VOICE)
Byte 7: asmAmount         (0x00..0x14)
```

| Aspect | V1 (`TABLE_SET_1`) | V2 (`TABLE_SET_2`) |
| :--- | :--- | :--- |
| **SPP UUID** | `96CC203E-5068-46ad-B32D-E316F5E069BA` | `956C7B26-D49A-4BA8-B03F-B17D393CB6E2` |
| **`NcAsmInquiredType`** | Coarse (`0x01`, `0x02`, `0x03`) | Fine-grained per feature matrix (`0x01`, `0x11`–`0x19`, `0x21`, `0x22`, `0x30`) |
| **Effect / Status** | Single byte `NcAsmEffect` (`0x00`/`0x01`/`0x10`/`0x11`) | Split into 2 bytes: `ValueChangeStatus` (`0x00`/`0x01`) + `NcAsmOnOffValue` (`0x00`/`0x01`) |
| **SettingType bytes** | Included inline in every SET/RET/NTFY (`NcAsmSettingType`, `AsmSettingType`) | Omitted — implied by `NcAsmInquiredType` |
| **NC vs ASM selector** | Implicit via `ncAsmAmount` vs `asmAmount` | Explicit `NcAsmMode` (`0x00` = NC, `0x01` = ASM) in `0x15`–`0x19` |

---

## 5. Concrete Hex Packet Examples (With Verified Checksums)

All frames below use `DataType.DATA_MDR` (`0x0C`), start marker `0x3E`, end marker `0x3C`, and checksum = `sum(DataType, SeqNo, Len[0..3], Payload) & 0xFF`. None of the inner bytes in these examples equal `0x3C`, `0x3D`, or `0x3E`, so no escaping is triggered.

> **Sequence Numbers:** The examples below show `SeqNo = 0x00` or `0x01` as illustration. In a live session, start at `0x00` and toggle (`0x00` ↔ `0x01`) after each `ACK` received from the earphones, recomputing the checksum (and escaping if any byte becomes `0x3C`/`0x3D`/`0x3E`).

### 5.1 ACK Frames (Host → Earphones)

- **ACK expecting next `seqNo = 0` (sent after receiving `DATA_MDR` with `seqNo = 1`):**
  ```text
  3E 01 00 00 00 00 00 01 3C
  ```
- **ACK expecting next `seqNo = 1` (sent after receiving `DATA_MDR` with `seqNo = 0`):**
  ```text
  3E 01 01 00 00 00 00 02 3C
  ```

### 5.2 Handshake / Discovery Frames

- **`CONNECT_GET_PROTOCOL_INFO` (`00 00`, `seqNo = 0`, checksum `0x0E`):**
  ```text
  3E 0C 00 00 00 00 02 00 00 0E 3C
  ```
- **`CONNECT_GET_SUPPORT_FUNCTION` (`06 00`, `seqNo = 0`, checksum `0x14`):**
  ```text
  3E 0C 00 00 00 00 02 06 00 14 3C
  ```
- **`NCASM_GET_CAPABILITY` for `0x17` (`60 17`, `seqNo = 1`, checksum `0x86`):**
  ```text
  3E 0C 01 00 00 00 02 60 17 86 3C
  ```

### 5.3 Primary WF-1000XM5 Examples — V2 Type `0x17` (`MODE_NC_ASM_DUAL_NC_MODE_SWITCH_AND_ASM_SEAMLESS`)

1. **Query Current ANC / Ambient Sound State (`NCASM_GET_PARAM`, `seqNo = 0`):**
   - Payload (2B): `66 17`
   - Checksum: `(0x0C + 0x00 + 0x02 + 0x66 + 0x17) & 0xFF = 0x8B`
   - Wire frame:
     ```text
     3E 0C 00 00 00 00 02 66 17 8B 3C
     ```

2. **Switch to Noise Canceling ON (`NCASM_SET_PARAM`, `seqNo = 0`):**
   - Payload (7B): `68 17 01 01 00 00 00` (`SET`, `0x17`, `CHANGED`, `ON`, `NC`, `NORMAL`, `level=0`)
   - Checksum: `(0x0C + 0x00 + 0x07 + 0x68 + 0x17 + 0x01 + 0x01) & 0xFF = 0x94`
   - Wire frame:
     ```text
     3E 0C 00 00 00 00 07 68 17 01 01 00 00 00 94 3C
     ```

3. **Switch to Ambient Sound — Level 15 (`0x0F`), Focus on Voice OFF (`NORMAL`, `seqNo = 1`):**
   - Payload (7B): `68 17 01 01 01 00 0F` (`SET`, `0x17`, `CHANGED`, `ON`, `ASM`, `NORMAL`, `level=15`)
   - Checksum: `(0x0C + 0x01 + 0x07 + 0x68 + 0x17 + 0x01 + 0x01 + 0x01 + 0x00 + 0x0F) & 0xFF = 0xA5`
   - Wire frame:
     ```text
     3E 0C 01 00 00 00 07 68 17 01 01 01 00 0F A5 3C
     ```

4. **Switch to Ambient Sound — Level 15 (`0x0F`), Focus on Voice ON (`VOICE`, `seqNo = 0`):**
   - Payload (7B): `68 17 01 01 01 01 0F` (`SET`, `0x17`, `CHANGED`, `ON`, `ASM`, `VOICE`, `level=15`)
   - Checksum: `(0x0C + 0x00 + 0x07 + 0x68 + 0x17 + 0x01 + 0x01 + 0x01 + 0x01 + 0x0F) & 0xFF = 0xA5`
   - Wire frame:
     ```text
     3E 0C 00 00 00 00 07 68 17 01 01 01 01 0F A5 3C
     ```

5. **Turn ANC & Ambient Sound OFF (`NCASM_SET_PARAM`, `seqNo = 1`):**
   - Payload (7B): `68 17 01 00 00 00 00` (`SET`, `0x17`, `CHANGED`, `OFF`, `NC`, `NORMAL`, `level=0`)
   - Checksum: `(0x0C + 0x01 + 0x07 + 0x68 + 0x17 + 0x01 + 0x00) & 0xFF = 0x94`
   - Wire frame:
     ```text
     3E 0C 01 00 00 00 07 68 17 01 00 00 00 00 94 3C
     ```

### 5.4 Fallback Examples — V2 Type `0x19` (`..._NA`, If Firmware Advertises Auto Ambient Sound)

- **Query State (`seqNo = 0`, checksum `0x8D`):**
  ```text
  3E 0C 00 00 00 00 02 66 19 8D 3C
  ```
- **Noise Canceling ON (`NA=OFF`, `Sensitivity=STANDARD`, `seqNo = 0`, checksum `0x98`):**
  ```text
  3E 0C 00 00 00 00 09 68 19 01 01 00 00 00 00 00 98 3C
  ```
- **Ambient Sound Level 15, Voice ON (`NA=OFF`, `Sensitivity=STANDARD`, `seqNo = 1`, checksum `0xAA`):**
  ```text
  3E 0C 01 00 00 00 09 68 19 01 01 01 01 0F 00 00 AA 3C
  ```
- **ANC & Ambient Sound OFF (`seqNo = 0`, checksum `0x97`):**
  ```text
  3E 0C 00 00 00 00 09 68 19 01 00 00 00 00 00 00 97 3C
  ```

---

## 6. Model-Dependent Branches & Runtime Notes

1. **Exact `NcAsmInquiredType` advertised by firmware:**
   - WF-1000XM5 typically advertises `0x17` (`MODE_NC_ASM_DUAL_NC_MODE_SWITCH_AND_ASM_SEAMLESS`), though newer firmware revisions or models with Auto Ambient Sound may advertise `0x19` (`..._NA`, 9-byte payload) or `0x16` (`DUAL_SINGLE`, 8-byte payload).
   - **How to verify:** Send `CONNECT_GET_SUPPORT_FUNCTION` (`3E 0C 00 00 00 00 02 06 00 14 3C`) or probe `NCASM_GET_PARAM` (`66 17` vs `66 19`) and inspect the returned `NCASM_RET_PARAM` (`0x67`) byte 1 and length.
2. **Ambient Sound level range (`min`–`max`):**
   - Seamless ASM models use `1`–`20` (`0x01`–`0x14`) for active Ambient Sound and `0x00` when inactive; exact step count is returned by `NCASM_RET_CAPABILITY` (`0x61`).
3. **Preserving previous `AmbientSoundMode` / `asmLevel` when switching to NC or OFF:**
   - Some firmware revisions remember the last ASM level independently, while others overwrite it with the bytes sent in `NCASM_SET_PARAM`. To preserve the last ASM slider/voice setting when toggling back, read the current state via `NCASM_GET_PARAM` first and echo back its `AmbientSoundMode` and `asmLevel` bytes when sending NC ON or OFF.
4. **Minimum required handshake on macOS RFCOMM:**
   - Standard clients send `CONNECT_GET_PROTOCOL_INFO` (`0x00`) → `CONNECT_GET_CAPABILITY_INFO` (`0x02`) → `CONNECT_GET_DEVICE_INFO` (`0x04`) → `CONNECT_GET_SUPPORT_FUNCTION` (`0x06`) → `NCASM_GET_CAPABILITY` (`0x60`) before control commands.
5. **Multipoint / concurrent phone connection:**
   - If a phone is connected simultaneously over multipoint, expect unsolicited `NCASM_NTFY_PARAM` (`0x69`) frames and remember to ACK every incoming `DATA_MDR` frame (`seqNo ^ 1`) so the earphones do not drop your RFCOMM channel.
