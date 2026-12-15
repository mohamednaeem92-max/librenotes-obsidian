/*
 * LibreNotes Standalone — Capacitor configuration (Android).
 * The web assets are the shared standalone renderer built from app/linux
 * (same UI, engines and open file format; only the platform bridge differs).
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.github.mohamednaeem92max.librenotes",
  appName: "LibreNotes",
  webDir: "../linux/dist/renderer",
  android: {
    backgroundColor: "#171a21",
  },
};

export default config;
