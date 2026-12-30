# Client marks and subscription import formats

SwiftCloud uses these unmodified, locally served app icons only to identify the third-party clients supported by the subscription importer. The icons and marks remain the property of their respective owners and do not represent affiliation, sponsorship, or endorsement. These assets are not MiSub-authored MIT artwork. No external images, tracking, renderer scripts or conversion APIs are requested by the browser.

| Local file | Official upstream source | Rights / provenance | SHA-256 |
| --- | --- | --- | --- |
| clash-verge-rev-official.png | [Clash Verge Rev repository at pinned commit](https://github.com/clash-verge-rev/clash-verge-rev/blob/6f1977a59cc647db7887b8ad63b4859e6661c406/src-tauri/icons/icon.png) | Upstream repository GPL-3.0; Clash Verge Rev project mark | ee04739a049564e34c7fee4fcc649f6dd195598c645bf061c1696e3099d67b08 |
| v2rayng-official.png | [v2rayNG repository at pinned commit](https://github.com/2dust/v2rayNG/blob/49a17b3da81381fd7e22a23617f71a6bb4988831/V2rayNG/app/src/main/res/mipmap-xxhdpi/ic_launcher.png) | Upstream repository GPL-3.0; 2dust / v2rayNG mark | 4690cd9918969a103b6e9ec066119d52ace7614224093dd6f8f390744807ae94 |
| shadowrocket-official.jpg | [Official App Store listing](https://apps.apple.com/us/app/shadowrocket/id932747118) / public Apple lookup API (id 932747118, US, artworkUrl100) | Shadow Launch Technology Limited; proprietary App Store artwork, rights reserved; used for client identification only | 15015c931552a350d60791b9c6393725cf20a61906f5b5b911726cecae9b3779 |
| surge-official.jpg | [Official App Store listing](https://apps.apple.com/us/app/surge-5/id1442620678) / public Apple lookup API (id 1442620678, US, artworkUrl100) | Surge Networks Inc.; proprietary App Store artwork, rights reserved; used for client identification only | 66b430aabdb0835f9158768e248cab0827710290d2be461bcb2637b5a99b687a |

The upstream GPL-3.0 license text is retained in [third-party/GPL-3.0.txt](third-party/GPL-3.0.txt); each open-source PNG is unmodified and its original/source repository is linked above. Proprietary artwork is not represented as open-licensed.

Verified import schemes:

- Clash Verge Rev [official URL-scheme documentation](https://github.com/clash-verge-rev/clash-verge-rev.github.io/blob/main/docs/guide/url_schemes.md): clash://install-config?url=&lt;percent-encoded Clash URL&gt;. The user can also copy the Clash-format HTTPS URL to import manually.
- v2rayNG: [official Android manifest and handler](https://github.com/2dust/v2rayNG/blob/49a17b3da81381fd7e22a23617f71a6bb4988831/V2rayNG/app/src/main/java/com/v2ray/ang/vm/UrlSchemeViewModel.kt). install-sub accepts the url query parameter; the selected V2Ray link is a Base64 subscription.
- Surge: [official manual](https://manual.nssurge.com/tools/url-scheme.html) specifies surge:///install-config?url=&lt;percent-encoded Surge URL&gt;; client/version/license support is determined by Surge.
- Shadowrocket: retains the existing standard Base64 subscription path (shadowrocket://add/sub://&lt;standard Base64 URL&gt;?remark=SC-Meter), corroborated by the existing MiSub implementation and public interoperability reports; no published vendor URL-scheme manual was found. Manual copy remains available.
- Universal: fixed HTTPS subscription address, with copy and QR only; no generic unsupported launch URI.

The importer only accepts the current, authenticated SwiftCloud subscription origin and the chosen format; no third-party conversion or unsupported SSR options.

Additional client assets (December 30, 2026):

| Local file | Source | SHA-256 |
| --- | --- | --- |
| clash-original.png | [Dreamacro original artwork in archived fork](https://github.com/fossabot/clash/blob/master/docs/logo.png) | 0d48a2ea1ee05ad4579b6e6996889548fa8a61a5ff6c85a32f7622cddfcb5782 |
| singbox-official.png | [SagerNet official desktop repository](https://github.com/SagerNet/sing-box-for-desktop/blob/main/resources/icons/512x512.png) | 11341c4daeb3362ea450b4331600c1ec8d537197cedab9c1995d51a250b5b4bd |
| quantumultx-official.jpg | [Cross Utility official App Store listing](https://apps.apple.com/us/app/quantumult-x/id1443988620) (Apple lookup artworkUrl100) | 83f644d4634026bc2c88f3b90f9e3d087dff5f27bdfe74fcaed0518299e822b5 |
| surfboard-official.png | [Surfboard official manual logo](https://getsurfboard.com/img/logo.png) | e574af1e4df10bd6721fc102cbb72615024415aef2b9854815debc3c8db9bbbcf |

- [Quantumult X official URL scheme](https://github.com/crossutility/Quantumult-X/blob/master/url-scheme.md): add-resource with JSON server_remote. Current native export includes the three compatible Shadowsocks servers only.
- [sing-box official remote profiles](https://sing-box.sagernet.org/en/docs/clients/general/): import-remote-profile. Current native JSON export includes SS and VLESS; HY2 is omitted because leaf certificate hashes cannot be reused as public-key hashes.
- [Surfboard official deeplink](https://getsurfboard.com/docs/deeplink/): install-config, with the existing Surge-style configuration. [Documented profile syntax](https://getsurfboard.com/docs/ai-profile-guide/reference/) supports the existing SS, VLESS REALITY and HY2 fields (latest app versions).
