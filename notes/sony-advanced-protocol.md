# Sony Tandem V2 Advanced Protocol Specification (Table 1 & Table 2)

Static-analysis-verified protocol specification for Sony Tandem V2 (`TABLE_SET_2`, targeting WF-1000XM5 and compatible V2 models) extracted from `apks/base.apk` (`com.sony.songpal.tandemfamily.message.mdr.v2.*`).

> **Transport & Framing:** See [`notes/sony-anc-protocol.md`](./sony-anc-protocol.md) for framing (`0x3E ... 0x3C`), escaping (`0x3C`/`0x3D`/`0x3E`), checksums, sequence number toggling (`0` ↔ `1`), and `NCASM_*`.
> - **Table 1 commands** travel over `DataType.DATA_MDR = 0x0C` (ACK required).
> - **Table 2 commands** travel over `DataType.DATA_MDR_NO2 = 0x0E` (ACK required).
> - **Critical polarity note:** Unlike `NcAsmOnOffValue` (`OFF=0x00, ON=0x01`), Sony's shared `OnOffSettingValue` and `EnableDisable` enums use **`ON / ENABLE = 0x00`** and **`OFF / DISABLE = 0x01`**.

---

## 1. Shared V2 Enums & Conventions

| Enum | Values |
| :--- | :--- |
| **`OnOffSettingValue`** | `0x00` = `ON`, `0x01` = `OFF` |
| **`EnableDisable`** | `0x00` = `ENABLE`, `0x01` = `DISABLE` |
| **Length-prefixed UTF-8 string** (`table1.e`) | `Byte 0`: `uint8 len`, `Bytes 1..len`: UTF-8 bytes (no null terminator) |
| **Bluetooth MAC address** (Table 2 Peripheral) | Fixed **17 ASCII bytes**, e.g., `"AA:BB:CC:DD:EE:FF"` (no length prefix, no null terminator) |

---

## 2. Device Info, Support Functions, Battery & Codec

### 2.1 `CONNECT_GET_DEVICE_INFO` (`0x04`) / `CONNECT_RET_DEVICE_INFO` (`0x05`) — Table 1 (`0x0C`)

| `DeviceInfoType` | Byte | Request Payload | Response Payload (`0x05`) |
| :--- | :---: | :--- | :--- |
| `MODEL_NAME` | `0x01` | `04 01` | `05 01 <len:u8> <utf8[len]>` |
| `FW_VERSION` | `0x02` | `04 02` | `05 02 <len:u8> <utf8[len]>` |
| `SERIES_AND_COLOR_INFO` | `0x03` | `04 03` | `05 03 <ModelSeries:u8> <ModelColor:u8>` |
| `INSTRUCTION_GUIDE` | `0x04` | `04 04` | `05 04 ...` |

- **`ModelSeries`**: `0x00=NO_SERIES`, `0x10=EXTRA_BASS`, `0x11=ULT_POWER_SOUND`, `0x20=HEAR`, `0x30=PREMIUM`, `0x40=SPORTS`, `0x50=CASUAL`, `0x60=LINK_BUDS`, `0x70=NECKBAND`, `0x80=LINKPOD`, `0x90=GAMING`.
- **`ModelColor`**: `0x00=Default`, `0x01=Black`, `0x02=White`, `0x03=Silver`, `0x04=Red`, `0x05=Blue`, `0x06=Pink`, `0x07=Yellow`, `0x08=Green`, `0x09=Gray`, `0x0A=Gold`, `0x0B=Cream`, `0x0C=Orange`, `0x0D=Brown`, `0x0E=Violet` (`+0x10` for `-I` variants).

**Hex Examples (`DATA_MDR = 0x0C`, `seqNo = 0`):**
- Get Model Name: `3E 0C 00 00 00 00 02 04 01 13 3C` (checksum `(0x0C+0x00+0x02+0x04+0x01) & 0xFF = 0x13`)
- Get FW Version: `3E 0C 00 00 00 00 02 04 02 14 3C` (checksum `0x14`)
- Get Series/Color: `3E 0C 00 00 00 00 02 04 03 15 3C` (checksum `0x15`)

### 2.2 `CONNECT_GET_SUPPORT_FUNCTION` (`0x06`) / `CONNECT_RET_SUPPORT_FUNCTION` (`0x07`) — Table 1 (`0x0C`) & Table 2 (`0x0E`)

- **Request**: `06 00` (send on `0x0C` for Table 1 functions, and on `0x0E` for Table 2 functions).
- **Response**:
  ```text
  Byte 0: 0x07 (CONNECT_RET_SUPPORT_FUNCTION)
  Byte 1: 0x00 (FIXED_VALUE)
  Byte 2: count (uint8)
  Bytes 3..3+2*count-1: pairs of [functionType:u8, priority/flag:u8]
  ```
- **Hex Example (Table 2 `0x0E`, `seqNo = 0`):** `3E 0E 00 00 00 00 02 06 00 16 3C` (checksum `0x16`).

#### Key `FunctionType` Values (Table 1 — `Table.NO_1`)

| Hex | Name |
| :---: | :--- |
| `0x12` | `CODEC_INDICATOR` |
| `0x20` / `0x28` | `BATTERY_LEVEL_INDICATOR` / `BATTERY_LEVEL_WITH_THRESHOLD` |
| `0x21` / `0x29` | `LEFT_RIGHT_BATTERY_LEVEL_INDICATOR` / `LR_BATTERY_LEVEL_WITH_THRESHOLD` |
| `0x22` / `0x2A` | `CRADLE_BATTERY_LEVEL_INDICATOR` / `CRADLE_BATTERY_LEVEL_WITH_THRESHOLD` |
| `0x23` | `POWER_OFF` |
| `0x24` / `0x25` | `AUTO_POWER_OFF` / `AUTO_POWER_OFF_WITH_WEARING_DETECTION` |
| `0x50` / `0x52` / `0x53` | `PRESET_EQ` / `PRESET_EQ_NON_CUSTOMIZABLE` / `PRESET_EQ_AND_ULT_MODE` |
| `0x6A` / `0x6B` / `0x6D` | `NCASM` Dual/Single (`0x16`), Dual (`0x17`), Dual+NoiseAdaptive (`0x19`) |
| `0xE1` / `0xE3` | `CONNECTION_MODE_SOUND_QUALITY_CONNECTION_QUALITY` / `..._WITH_LDAC_STATUS` |
| `0xE2` / `0xED` | `UPSCALING_AUTO_OFF` / `UPSCALING_AUTO_OFF_WITH_STATUS_DISABLE_REASON` |
| `0xF1` | `PLAYBACK_CONTROL_BY_WEARING_REMOVING_HEADPHONE_ON_OFF` |
| `0xF2` / `0xFC` | `SMART_TALKING_MODE_TYPE1` / `SMART_TALKING_MODE_TYPE2` |
| `0xF3` / `0xFE` | `ASSIGNABLE_SETTING` / `ASSIGNABLE_SETTING_WITH_LIMITATION` |
| `0xF7` | `EARPIECE_SELECTION` |

#### Key `FunctionType` Values (Table 2 — `Table.NO_2`)

| Hex | Name |
| :---: | :--- |
| `0x30` | `PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT` |
| `0x31` | `SOURCE_SWITCH_CONTROL` |
| `0x32` / `0x33` | `PAIRING_DEVICE_MANAGEMENT_WITH_BLUETOOTH_CLASS_OF_DEVICE_CLASSIC_BT` / `..._CLASSIC_LE` |
| `0x40`–`0x45` | `VOICE_GUIDANCE_SETTING_*` (on/off, language, volume) |

### 2.3 Battery Status (`POWER_*`, Table 1 `0x0C`)

- **Opcodes**: `POWER_GET_STATUS = 0x22`, `POWER_RET_STATUS = 0x23`, `POWER_NTFY_STATUS = 0x25`.
- **`PowerInquiredType`**:
  - `0x00` = `BATTERY` (single), `0x08` = `BATTERY_WITH_THRESHOLD`
  - `0x01` = `LEFT_RIGHT_BATTERY`, `0x09` = `LR_BATTERY_WITH_THRESHOLD`
  - `0x02` = `CRADLE_BATTERY`, `0x0A` = `CRADLE_BATTERY_WITH_THRESHOLD`
- **`BatteryChargingStatus`**: `0x00 = NOT_CHARGING`, `0x01 = CHARGING`, `0x02 = UNKNOWN`, `0x03 = CHARGED`.
- **Single / Cradle Response (`0x23` / `0x25`)**:
  ```text
  Byte 0: 0x23 | 0x25
  Byte 1: 0x00 | 0x02 | 0x08 | 0x0A
  Byte 2: level (uint8, 0..100; 0xFF/invalid if unavailable)
  Byte 3: chargingStatus (BatteryChargingStatus)
  [Byte 4: threshold (optional when 0x08 / 0x0A)]
  ```
- **Left/Right Response (`0x23` / `0x25`)**:
  ```text
  Byte 0: 0x23 | 0x25
  Byte 1: 0x01 | 0x09
  Byte 2: leftLevel (uint8, 0..100)
  Byte 3: leftChargingStatus (BatteryChargingStatus)
  Byte 4: rightLevel (uint8, 0..100)
  Byte 5: rightChargingStatus (BatteryChargingStatus)
  [Bytes 6..7: leftThreshold, rightThreshold (optional when 0x09)]
  ```
- **Hex Example (Query L/R Battery, `seqNo = 0`):** `3E 0C 00 00 00 00 02 22 01 31 3C` (checksum `0x31`).

### 2.4 Active Bluetooth Audio Codec (`COMMON_*`, Table 1 `0x0C`)

- **Opcodes**: `COMMON_GET_STATUS = 0x12`, `COMMON_RET_STATUS = 0x13`, `COMMON_NTFY_STATUS = 0x15`.
- **`CommonInquiredType.AUDIO_CODEC = 0x02`**.
- **`AudioCodec`**: `0x00=UNSETTLED`, `0x01=SBC`, `0x02=AAC`, `0x10=LDAC`, `0x20=APT_X`, `0x21=APT_X_HD`, `0x30=LC3`, `0xFF=OTHER`.
- **Request**: `12 02` → **Response**: `13 02 <AudioCodec:u8>` (or `15 02 <AudioCodec:u8>`).
- **Hex Example (`seqNo = 0`):** `3E 0C 00 00 00 00 02 12 02 22 3C` (checksum `0x22`).

---

## 3. Equalizer (`EQEBB_*`, Table 1 `0x0C`)

- **Opcodes**:
  - `EQEBB_GET_CAPABILITY = 0x50`, `EQEBB_RET_CAPABILITY = 0x51`
  - `EQEBB_GET_PARAM = 0x56`, `EQEBB_RET_PARAM = 0x57`
  - `EQEBB_SET_PARAM = 0x58`, `EQEBB_NTFY_PARAM = 0x59`
  - `EQEBB_GET_EXTENDED_INFO = 0x5A`, `EQEBB_RET_EXTENDED_INFO = 0x5B`
- **`EqEbbInquiredType`**: `0x00 = PRESET_EQ`, `0x01 = EBB`, `0x02 = PRESET_EQ_NONCUSTOMIZABLE`, `0x03 = PRESET_EQ_AND_ULT_MODE`, `0x04 = PRESET_EQ_AND_ERRORCODE`.
- **`EqPresetId`** (all 59 values verified from `com.sony.songpal.tandemfamily.message.mdr.v2.table1.eqebb.param.EqPresetId` and `EqResourceMap$EqPresetIdResourceMap` + `res/values/strings.xml`):
  - **Standard / Genre (`0x00`–`0x07`)**: `0x00=OFF` ("Off"), `0x01=ROCK` ("Rock"), `0x02=POP` ("Pop"), `0x03=JAZZ` ("Jazz"), `0x04=DANCE` ("Dance"), `0x05=EDM` ("EDM"), `0x06=R_AND_B_HIP_HOP` ("R&B / Hip Hop"), `0x07=ACOUSTIC` ("Acoustic")
  - **Reserved (`0x08`–`0x0F`)**: `RESERVED_FOR_FUTURE_NO8`..`RESERVED_FOR_FUTURE_NO15`
  - **Sound Profile / Boost (`0x10`–`0x17`)**: `0x10=BRIGHT` ("Bright"), `0x11=EXCITED` ("Excited"), `0x12=MELLOW` ("Mellow"), `0x13=RELAXED` ("Relaxed"), `0x14=VOCAL` ("Vocal"), `0x15=TREBLE` ("Treble Boost"), `0x16=BASS` ("Bass Boost"), `0x17=SPEECH` ("Speech")
  - **Reserved (`0x18`–`0x1F`)**: `RESERVED_FOR_FUTURE_NO24`..`RESERVED_FOR_FUTURE_NO31`
  - **Gaming / FPS (`0x20`–`0x23`)**: `0x20=GAMING_EQ` ("Game"), `0x21=FPS_1` ("FPS-1"), `0x22=FPS_2` ("FPS-2"), `0x23=FPS_3` ("FPS-3")
  - **10-Band / Tone (`0x30`–`0x33`)**: `0x30=HEAVY` ("Heavy"), `0x31=CLEAR` ("Clear"), `0x32=HARD` ("Hard"), `0x33=SOFT` ("Soft")
  - **Manual & Custom (`0xA0`–`0xA5`)**: `0xA0=CUSTOM` ("Manual"), `0xA1=USER_SETTING1` ("Custom 1"), `0xA2=USER_SETTING2` ("Custom 2"), `0xA3=USER_SETTING3` ("Custom 3"), `0xA4=USER_SETTING4` ("Custom 4"), `0xA5=USER_SETTING5` ("Custom 5")
  - **Creators' EQ (`0xB0`–`0xBB`)**: `ARTIST_COLLAB1`..`ARTIST_COLLAB12` (12 dynamic slots; display name is read from the device-supplied UTF-8 string in `EQEBB_RET_CAPABILITY`)
  - **Sentinel (`0xFF`)**: `UNSPECIFIED` ("Unspecified")
  - **Name resolution (`EqResourceMap.d`)**: Fixed-word presets (`0x00`–`0x33`, `0xA0`–`0xA5`) use the localized app label; `ARTIST_COLLAB1..12` (`0xB0`–`0xBB`) and unknown/reserved IDs use the UTF-8 string returned by the headphones in `EQEBB_RET_CAPABILITY`.
  - **Preset switching (`j20.h.e`)**: Selecting a preset sends `EQEBB_SET_PARAM` with `bandCount = 0` (`bandSteps = []`); the headphones apply their stored DSP curve for that preset and report the resulting band levels via `EQEBB_NTFY_PARAM` / `EQEBB_RET_PARAM`.
- **`EQEBB_GET_CAPABILITY` (`50 00 01`) → `EQEBB_RET_CAPABILITY` (`0x51`)**:
  - Request (3 bytes, verified in `kn0.b$b.f` / `kn0.b$b.b`): `[0x50, EqEbbInquiredType, DisplayLanguage]` (`DisplayLanguage.ENGLISH = 0x01`, `UNDEFINED_LANGUAGE = 0x00`).
  - Response for `PRESET_EQ` (`0x00`), `PRESET_EQ_NONCUSTOMIZABLE` (`0x02`), `PRESET_EQ_AND_ERRORCODE` (`0x04`) (verified in `kn0.z.f` / `kn0.z$b.b`):
  ```text
  Byte 0: 0x51
  Byte 1: EqEbbInquiredType (0x00 | 0x02 | 0x04)
  Byte 2: bandCount (uint8, e.g., 6 for Clear Bass + 5 bands, or 10)
  Byte 3: levelSteps (uint8, e.g., 21 for -10..+10)
  Byte 4: presetCount (uint8)
  Bytes 5..: presetCount entries of [presetId:u8, nameLen:u8, utf8Name[nameLen]]
  ```
  - Response for `PRESET_EQ_AND_ULT_MODE` (`0x03`) (verified in `kn0.a0.f` / `kn0.a0$b.b`):
  ```text
  Byte 0: 0x51
  Byte 1: 0x03 (PRESET_EQ_AND_ULT_MODE)
  Byte 2: bandCount (uint8)
  Byte 3: levelSteps (uint8)
  Byte 4: ultModeSteps (uint8)
  Byte 5: presetCount (uint8)
  Bytes 6..: presetCount entries of [presetId:u8, nameLen:u8, utf8Name[nameLen]]
  ```
- **`EQEBB_GET_EXTENDED_INFO` (`5A 00`) → `EQEBB_RET_EXTENDED_INFO` (`0x5B`)**:
  ```text
  Byte 0: 0x5B
  Byte 1: 0x00 (PRESET_EQ)
  Byte 2: bandCount (uint8)
  Bytes 3..3+3*bandCount-1: 3-byte entries:
    [EqBandInformationType:u8, valueBE:u16]
    Types: 0x00=NO_INFORMATION, 0x01=HZ, 0x02=KHZ, 0x10=SPECIFIC_INFORMATION (0x0001 = CLEAR_BASS)
  ```
- **`EQEBB_RET_PARAM` (`0x57`) / `EQEBB_SET_PARAM` (`0x58`) / `EQEBB_NTFY_PARAM` (`0x59`)**:
  ```text
  Byte 0: 0x57 | 0x58 | 0x59
  Byte 1: EqEbbInquiredType (0x00 = PRESET_EQ)
  Byte 2: EqPresetId
  Byte 3: bandCount (uint8; 0 to select preset only, or N to set all N band steps)
  Bytes 4..4+bandCount-1: gainStep[i] (uint8 in 0..levelSteps-1; center = floor(levelSteps/2), e.g., 10 = 0 dB)
  ```
- **Hex Example (`EQEBB_SET_PARAM` Custom1, Clear Bass +2, 5 bands flat `[12, 10, 10, 10, 10, 10]`, `seqNo = 0`):**
  - Payload (10B): `58 00 A1 06 0C 0A 0A 0A 0A 0A`
  - Checksum: `(0x0C + 0x00 + 0x0A + 0x58 + 0x00 + 0xA1 + 0x06 + 0x0C + 5*0x0A) & 0xFF = 0x5B`
  - Frame: `3E 0C 00 00 00 00 0A 58 00 A1 06 0C 0A 0A 0A 0A 0A 5B 3C`

---

## 4. Tap / Touch Control Settings (`SYSTEM_*` Assignable Settings, Table 1 `0x0C`)

- **Opcodes**: `SYSTEM_GET_CAPABILITY = 0xF0`, `SYSTEM_RET_CAPABILITY = 0xF1`, `SYSTEM_GET_PARAM = 0xF6`, `SYSTEM_RET_PARAM = 0xF7`, `SYSTEM_SET_PARAM = 0xF8`, `SYSTEM_NTFY_PARAM = 0xF9`.
- **`SystemInquiredType`**: `0x03 = ASSIGNABLE_SETTINGS`, `0x0E = ASSIGNABLE_SETTINGS_WITH_LIMITATION`.
- **Enums**:
  - **`Key`**: `0x00=LEFT_SIDE`, `0x01=RIGHT_SIDE`, `0x02=CUSTOM`, `0x03=C`, `0x04=NC_AMB_KEY`, `0x05=NC_AMBIENT_KEY`.
  - **`Type` (KeyType)**: `0x00=TOUCH_SENSOR`, `0x01=BUTTON`, `0x02=FACE_TAP`.
  - **`Preset`**: `0x00=AMBIENT_SOUND_CONTROL`, `0x10=VOLUME_CONTROL`, `0x20=PLAYBACK_CONTROL`, `0x21=TRACK_CONTROL`, `0x30=VOICE_RECOGNITION`, `0x31=GOOGLE_ASSIST`, `0x32=AMAZON_ALEXA`, `0x35=AMBIENT_SOUND_CONTROL_QUICK_ACCESS`, `0x36=QUICK_ACCESS`, `0x45=AMBIENT_SOUND_CONTROL_MIC`, `0xFF=NO_FUNCTION`.
  - **`Action`**: `0x00=SINGLE_TAP`, `0x01=DOUBLE_TAP`, `0x02=TRIPLE_TAP`, `0x03=REPEAT_TAP`, `0x10=SINGLE_TAP_AND_HOLD`, `0x11=DOUBLE_TAP_AND_HOLD`, `0x21=LONG_PRESS_THEN_ACTIVATE`, `0x22=LONG_PRESS_DURING_ACTIVATE`.
  - **`Function`**: `0x00=NO_FUNCTION`, `0x01=NC_ASM_OFF`, `0x02=NC_ASM`, `0x10=QUICK_ATTENTION`, `0x20=PLAY_PAUSE`, `0x21=NEXT_TRACK`, `0x22=PREV_TRACK`, `0x23=VOLUME_UP`, `0x24=VOLUME_DOWN`, `0x30=VOICE_RECOGNITION`, `0x32=TALK_TO_GOOGLE_ASSISTANT`, `0x43=QUICK_ACCESS1`, `0x70=MIC_MUTE`, etc.
- **`SYSTEM_RET_CAPABILITY` (`0xF1` for `0x03`)**:
  ```text
  Byte 0: 0xF1
  Byte 1: 0x03 (or 0x0E)
  Byte 2: keyCount (uint8)
  For each key:
    key (1B), keyType (1B), defaultPreset (1B), presetCount (1B)
    For each preset:
      preset (1B), fixedActionCount (1B), customActionCount (1B)
      fixedActionCount  × [Action:1B, Function:1B]
      customActionCount × [Action:1B, defaultFunc:1B, candCount:1B, candFuncs[candCount]]
  ```
- **`SYSTEM_RET_PARAM` (`0xF7`) / `SYSTEM_SET_PARAM` (`0xF8`) / `SYSTEM_NTFY_PARAM` (`0xF9`)**:
  ```text
  Byte 0: 0xF7 | 0xF8 | 0xF9
  Byte 1: 0x03 (or 0x0E)
  Byte 2: presetCount (uint8, matches keyCount from capability, e.g., 2 for L + R)
  Bytes 3..3+presetCount-1: Preset byte per key in capability order
  ```
- **Hex Example (`SYSTEM_SET_PARAM` Left = Ambient Sound Control `0x00`, Right = Playback Control `0x20`, `seqNo = 0`):**
  - Payload (5B): `F8 03 02 00 20`
  - Checksum: `(0x0C + 0x00 + 0x05 + 0xF8 + 0x03 + 0x02 + 0x00 + 0x20) & 0xFF = 0x2E`
  - Frame: `3E 0C 00 00 00 00 05 F8 03 02 00 20 2E 3C`
- **Firmware constraint (WF-1000XM5 FW 6.1.0):** `PLAYBACK_CONTROL` (`0x20`) is the only preset that includes `LONG_PRESS_THEN_ACTIVATE -> VOICE_RECOGNITION` (`0x30`). While `VOICE_ASSISTANT_SETTINGS` (`SystemInquiredType = 0x04`, `FunctionType = 0xF4`) is active (`!= 0xFF`), the WF-1000XM5 firmware rejects any `F8 03` pair where neither side is assigned to `PLAYBACK_CONTROL`, echoing back the previous presets in `F9 03`. Sending `SYSTEM_SET_PARAM [0x04]` with `VoiceAssistant.NO_FUNCTION` (`F8 04 FF`, verified in `eo0.e2$b.h` / `fo0.i.a`) disables Voice Assistant and allows assigning both earbuds freely.

---

## 5. Device Switching & Multipoint (`PERIPHERAL_*`, Table 2 `0x0E`)

All commands below use **`DataType.DATA_MDR_NO2 = 0x0E`**.

- **Table 2 Opcodes**:
  - `PERI_GET_CAPABILITY = 0x30`, `PERI_RET_CAPABILITY = 0x31`
  - `PERI_GET_STATUS = 0x32`, `PERI_RET_STATUS = 0x33`, `PERI_SET_STATUS = 0x34`, `PERI_NTFY_STATUS = 0x35`
  - `PERI_GET_PARAM = 0x36`, `PERI_RET_PARAM = 0x37`, `PERI_SET_PARAM = 0x38`, `PERI_NTFY_PARAM = 0x39`
  - `PERI_SET_EXTENDED_PARAM = 0x3C`, `PERI_NTFY_EXTENDED_PARAM = 0x3D`
- **`PeripheralInquiredType`**:
  - `0x00 = PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT`
  - `0x01 = SOURCE_SWITCH_CONTROL`
  - `0x02 = PAIRING_DEVICE_MANAGEMENT_WITH_BLUETOOTH_CLASS_OF_DEVICE`
- **`PeripheralBluetoothMode`**: `0x00 = NORMAL_MODE`, `0x01 = INQUIRY_SCAN_MODE` (pairing mode).
- **`ConnectivityActionType`**: `0x00 = DISCONNECT`, `0x01 = CONNECT`, `0x02 = UNPAIR`.

### 5.1 Query & Receive Paired / Connected Devices (`0x36` / `0x37` / `0x39`)
- **Request**: `36 <inquiredType>` (`0x00` or `0x02`).
- **Response (`0x37` / `0x39`)**:
  - For `0x00` (`CLASSIC_BT`):
    ```text
    Byte 0: 0x37 | 0x39
    Byte 1: 0x00
    Byte 2: deviceCount (uint8)
    For each device:
      mac (17B ASCII "AA:BB:CC:DD:EE:FF")
      connectedIndex (1B: 0 = disconnected, >0 = connected slot)
      nameLen (1B uint8)
      name (nameLen B UTF-8)
    Trailing Byte: activePlaybackDeviceIndex / extra (1B uint8)
    ```
  - For `0x02` (`WITH_BLUETOOTH_CLASS_OF_DEVICE`):
    Same as `0x00`, except **3 extra bytes** (24-bit Class of Device) appear immediately after `connectedIndex` and before `nameLen`.

### 5.2 Connect / Disconnect / Unpair a Device (`PERI_SET_EXTENDED_PARAM = 0x3C`)
```text
Byte 0:     0x3C
Byte 1:     0x00 | 0x02 (PeripheralInquiredType)
Byte 2:     ConnectivityActionType (0x00=DISCONNECT, 0x01=CONNECT, 0x02=UNPAIR)
Bytes 3..19: 17-byte ASCII MAC address ("AA:BB:CC:DD:EE:FF")
```

### 5.3 Switch Active Audio Playback Device (`SOURCE_SWITCH_CONTROL = 0x01`)
```text
Byte 0:     0x3C (PERI_SET_EXTENDED_PARAM)
Byte 1:     0x01 (SOURCE_SWITCH_CONTROL)
Bytes 2..18: 17-byte ASCII MAC address ("AA:BB:CC:DD:EE:FF")
```

### 5.4 Pairing Mode & Multipoint Status (`PERI_GET_STATUS = 0x32` / `PERI_SET_STATUS = 0x34`)
- **Status (`0x33` / `0x34` / `0x35`)**:
  ```text
  Byte 0: 0x33 | 0x34 | 0x35
  Byte 1: 0x00 | 0x02
  Byte 2: PeripheralBluetoothMode (0x00=NORMAL_MODE, 0x01=INQUIRY_SCAN_MODE)
  Byte 3: EnableDisable (0x00=ENABLE, 0x01=DISABLE)
  ```

---

## 6. Eartip Fit Test (`WEARING_STATUS_DETECTOR = 0x06`, Table 1 `0x0C`)

Advertised via `FunctionType.WEARING_STATUS_DETECTOR = 0xF6` (verified in `eo0.k2$b`, `eo0.f2$b`, `eo0.y$b`, `eo0.w0$b` in `apks/base.apk`).

- **Enter / Exit Fit Test Mode (`SYSTEM_SET_STATUS = 0xF4`, `eo0.k2`)**:
  ```text
  Byte 0: 0xF4
  Byte 1: 0x06 (WEARING_STATUS_DETECTOR)
  Byte 2: EarpieceFittingDetectionModeStatus (0x00 = MODE_OUT, 0x01 = MODE_IN)
  Byte 3: numSelectedEarpieces (uint8, e.g., 1)
  ```
- **Mode Status Notification (`SYSTEM_NTFY_STATUS = 0xF5` / `SYSTEM_RET_STATUS = 0xF3`, `eo0.h0` / `fo0.l`)**:
  - `Byte 2`: `CommonStatus` (`0x00=ENABLE`, `0x01=DISABLE`)
  - `Byte 3`: `EarpieceFittingDetectionModeStatus` (`0x00=MODE_OUT`, `0x01=MODE_IN`)
  - `Byte 4`: `numSelectedEarpieces` (uint8)
  - `Byte 5`: `EarpieceFittingDetectionModeResultCode` (`0x00=NO_ERROR`, `0x01=FORCEFULLY_CHANGED_FROM_ACC_BY_GENERAL_ERROR`)
- **Start / Cancel Measurement (`SYSTEM_SET_PARAM = 0xF8`, `eo0.f2`)**:
  ```text
  Byte 0: 0xF8
  Byte 1: 0x06 (WEARING_STATUS_DETECTOR)
  Byte 2: EarpieceFittingDetectionOperation (0x00=DETECTION_START, 0x01=DETECTION_CANCEL, 0x02=DETECTION_START_FORCEFUL)
  Byte 3: detectionIndex (uint8, e.g., 0)
  Byte 4: EarpieceSeries (0x00=OTHER, 0x01=POLYURETHANE, 0x02=HYBRID, 0x03=SOFT_FITTING, 0xFF=NOT_DETERMINED)
  Byte 5: EarpieceSize (0x00=SS, 0x01=S, 0x02=M, 0x03=L, 0x04=LL, 0xFF=NOT_DETERMINED)
  ```
- **Progress Notification (`SYSTEM_NTFY_PARAM = 0xF9` / `SYSTEM_RET_PARAM = 0xF7`, `eo0.y` / `fo0.j`)**:
  - `Byte 2`: `EarpieceFittingDetectionOperationStatus` (`0x00=NOT_STARTED`, `0x01=STARTED`, `0x02=COMPLETED_SUCCESSFULLY`, `0x03=COMPLETED_UNSUCCESSFULLY`).
  - `Byte 3`: `EarpieceFittingDetectionOperationErrorCode` (`0x00=NO_ERROR`, `0x01=LEFT_CONNECTION_ERROR`, `0x02=RIGHT_CONNECTION_ERROR`, `0x03=FUNCTION_UNAVAILABLE_ERROR`, `0x04=LEFT_FITTING_ERROR`, `0x05=RIGHT_FITTING_ERROR`, `0x06=BOTH_FITTING_ERROR`, `0x07=MEASURING_ERROR`).
- **Result Notification (`SYSTEM_NTFY_EXT_PARAM = 0xFD` / `SYSTEM_RET_EXT_PARAM = 0xFB`, `eo0.l` / `eo0.w0` / `fo0.f`)**:
  - `Byte 2`: Left `EarpieceFittingDetectionResult` (`0x00 = GOOD` / Airtight, `0x01 = POOR` / Air leak detected).
  - `Byte 3`: Right `EarpieceFittingDetectionResult` (`0x00 = GOOD`, `0x01 = POOR`).

---

## 7. Quick-Win Settings

### 7.1 Speak-to-Chat (`SMART_TALKING_MODE_TYPE1 = 0x02` / `TYPE2 = 0x0C`, Table 1 `0x0C`)
- **On/Off (`SYSTEM_GET_PARAM = 0xF6` / `SYSTEM_RET_PARAM = 0xF7` / `SYSTEM_SET_PARAM = 0xF8` / `SYSTEM_NTFY_PARAM = 0xF9`)**:
  - `F8 <0x02|0x0C> <modeOnOff:OnOffSettingValue> <previewOnOff:OnOffSettingValue>` (`0x00=ON`, `0x01=OFF`).
- **Sensitivity & Timeout (`SYSTEM_GET_EXT_PARAM = 0xFA` / `0xFB` / `0xFC` / `0xFD`)**:
  - `DetectSensitivity`: `0x00=AUTO`, `0x01=HIGH`, `0x02=LOW`.
  - `ModeOutTime`: `0x00=FAST (5s)`, `0x01=MID (15s)`, `0x02=SLOW (30s)`, `0x03=NONE (Manual)`.
  - `TYPE1 (0x02)`: `FC 02 <sensitivity> <voiceFocusOnOff> <modeOutTime>` (5B).
  - `TYPE2 (0x0C)`: `FC 0C <sensitivity> <modeOutTime>` (4B).

### 7.2 Audio Quality (`AUDIO_*`, Table 1 `0x0C`)
- **BT Connection Quality (`AudioInquiredType = 0x00` or `0x02`)**:
  - `AUDIO_GET_PARAM = E6 <0x00|0x02>`, `AUDIO_SET_PARAM = E8 <0x00|0x02> <PriorMode>`
  - `PriorMode`: `0x00 = SOUND_QUALITY_PRIOR`, `0x01 = CONNECTION_QUALITY_PRIOR`, `0x02 = LOW_LATENCY_PRIOR_BETA`.
- **DSEE Extreme / Upscaling (`AudioInquiredType = 0x01` or `0x0B`)**:
  - `AUDIO_GET_PARAM = E6 <0x01|0x0B>`, `AUDIO_SET_PARAM = E8 <0x01|0x0B> <UpscalingTypeAutoOff>`
  - `UpscalingTypeAutoOff`: `0x00 = OFF`, `0x01 = AUTO`.

### 7.3 Wear Detection, Auto Power Off & Power Off (Table 1 `0x0C`)
- **Pause When Removed (`SystemInquiredType = 0x01`)**:
  - `SYSTEM_GET_PARAM = F6 01`, `SYSTEM_SET_PARAM = F8 01 <OnOffSettingValue>` (`0x00=ON`, `0x01=OFF`).
- **Auto Power Off (`PowerInquiredType = 0x04` or `0x05`)**:
  - `POWER_GET_PARAM = 26 <0x04|0x05>`, `POWER_SET_PARAM = 28 <0x04|0x05> <activeElem> <lastActiveElem>`
  - Elements: `0x00=5 min`, `0x01=30 min`, `0x02=60 min`, `0x03=180 min`, `0x04=15 min`, `0x10=Off when removed`, `0x11=Disable`.
- **Power Off (`PowerInquiredType = 0x03`)**:
  - `POWER_SET_PARAM = 28 03 01` (`PowerOffSettingValue.USER_POWER_OFF = 0x01`).

### 7.4 Voice Guidance (`VOICE_GUIDANCE_*`, Table 2 `0x0E`)
- **Opcodes**: `GET_PARAM = 0x46`, `RET_PARAM = 0x47`, `SET_PARAM = 0x48`, `NTFY_PARAM = 0x49`.
- **On/Off (`VoiceGuidanceInquiredType = 0x00..0x03`)**:
  - `48 <inquiredType> <OnOffSettingValue>` (`0x00=ON`, `0x01=OFF`).
- **Volume (`VoiceGuidanceInquiredType = 0x20` or `0x21`)**:
  - `48 <0x20|0x21> <int8 volume>` (signed 8-bit, e.g., `-2..+2`).
