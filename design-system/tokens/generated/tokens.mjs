/**
 * GENERATED FILE — DO NOT EDIT DIRECTLY.
 * Source: design-system/tokens/tokens.dtcg.json
 * Compiler: design-system/tokens/build-tokens.mjs
 */

export const TOKENS = Object.freeze({
  "$schema": "https://tr.designtokens.org/format/",
  "$description": "Blackboard Surround Design System — W3C DTCG Token Specification (Issue #44). Calibrated for WCAG 2.1 AA/AAA compliance and CVD-safe categorical distinction.",
  "color": {
    "surface": {
      "field": {
        "$type": "color",
        "$value": "#2a2c2f",
        "$description": "Dark dotted Surround workspace backdrop behind peripheral sheets and centre chat.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(29.23% 0.0061 258.4)",
            "contrast": "Dark ground; ink.on-dark.primary achieves 12.26:1 (AAA)."
          }
        }
      },
      "substrate": {
        "$type": "color",
        "$value": "#2d2f32",
        "$description": "Recessed seam ground separating hardware-inspired instrument plates.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(30.44% 0.0061 258.4)",
            "contrast": "Structural seam divider beneath plates."
          }
        }
      },
      "paper": {
        "$type": "color",
        "$value": "#fbfbfa",
        "$description": "Warm reading paper ground for the central conversation transcript.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(98.78% 0.0013 106.4)",
            "contrast": "Light reading ground; ink.primary achieves 16.51:1 (AAA)."
          }
        }
      },
      "plate": {
        "$type": "color",
        "$value": "#f3f4f5",
        "$description": "Primary raised instrument plate surface for Surround sheets.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(96.67% 0.0017 247.8)",
            "contrast": "Light instrument ground; ink.primary achieves 15.52:1 (AAA)."
          }
        }
      },
      "plate-2": {
        "$type": "color",
        "$value": "#e6e8ea",
        "$description": "Secondary recessed well and table header plate surface.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(93.00% 0.0035 247.9)",
            "contrast": "Worst-case light text ground; ink.muted achieves 4.86:1 (AA)."
          }
        }
      },
      "plate-3": {
        "$type": "color",
        "$value": "#d6d9dc",
        "$description": "Deeply recessed fader grooves, meter tracks, and structural inset wells.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(88.38% 0.0053 247.9)",
            "contrast": "Non-text control track surface."
          }
        }
      },
      "cap": {
        "$type": "color",
        "$value": "#fbfbfc",
        "$description": "Tactile raised keycap and fader cap face.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(98.84% 0.0013 286.4)",
            "contrast": "Light interactive cap; ink.primary achieves 16.57:1 (AAA)."
          }
        }
      },
      "cap-dark": {
        "$type": "color",
        "$value": "#232629",
        "$description": "Dark machined cap and Unforgeable Host Chrome secondary ground.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(26.68% 0.0071 248.1)",
            "contrast": "Dark chrome ground; ink.on-dark.primary achieves 13.31:1 (AAA)."
          }
        }
      },
      "display": {
        "$type": "color",
        "$value": "#111315",
        "$description": "Deep instrument LCD / glass display ground and primary Unforgeable Host Chrome bar.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(18.54% 0.0052 248.1)",
            "contrast": "Deepest dark ground; ink.on-dark.primary achieves 16.30:1 (AAA), glass achieves 12.05:1 (AAA)."
          }
        }
      },
      "display-2": {
        "$type": "color",
        "$value": "#1a1d20",
        "$description": "Dark bezel and elevated panel within instrument displays and host chrome.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(22.89% 0.0074 248.1)",
            "contrast": "Dark bezel ground; ink.on-dark.primary achieves 14.87:1 (AAA)."
          }
        }
      },
      "glass": {
        "$type": "color",
        "$value": "#a9d6f2",
        "$description": "Phosphor-cyan readout accent reserved for dark instrument displays and host telemetry.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(85.36% 0.0612 235.8)",
            "contrast": "12.05:1 on display (#111315), 9.06:1 on field (#2a2c2f)."
          }
        }
      },
      "alu": {
        "$type": "color",
        "$value": "#c2c5c8",
        "$description": "Anodised aluminium chassis perimeter framing instrument groups.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(82.20% 0.0054 247.9)",
            "contrast": "Structural chassis trim."
          }
        }
      },
      "alu-hi": {
        "$type": "color",
        "$value": "#eceef0",
        "$description": "Top specular chamfer highlight on anodised aluminium frames.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(94.82% 0.0034 247.9)",
            "contrast": "1px chamfer highlight."
          }
        }
      },
      "alu-lo": {
        "$type": "color",
        "$value": "#8e9296",
        "$description": "Bottom shadow chamfer on anodised aluminium frames.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(65.79% 0.0075 247.9)",
            "contrast": "1px chamfer shadow."
          }
        }
      },
      "highlight": {
        "$type": "color",
        "$value": "#fff3c4",
        "$description": "Warm temporary flash highlight for cross-highlighted turns and referenced entities.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(96.21% 0.0619 95.4)",
            "contrast": "ink.primary achieves 15.53:1 (AAA) on highlight."
          }
        }
      }
    },
    "ink": {
      "primary": {
        "$type": "color",
        "$value": "#1a1c1e",
        "$description": "Primary body, heading, and figure ink on light paper and plate surfaces.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(22.52% 0.0049 248.0)",
            "contrast": "16.51:1 on paper, 15.52:1 on plate, 13.91:1 on plate-2, 5.00:1 on orange.mark."
          }
        }
      },
      "secondary": {
        "$type": "color",
        "$value": "#4c5156",
        "$description": "Secondary prose, subheadings, and supporting metadata on light surfaces.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(43.22% 0.0105 248.1)",
            "contrast": "7.74:1 on paper, 7.28:1 on plate, 6.53:1 on plate-2 (AA/AAA)."
          }
        }
      },
      "muted": {
        "$type": "color",
        "$value": "#5f646a",
        "$description": "Minimum-contrast WCAG AA muted ink for mono legends, units, and timestamps on light surfaces (replaces failing #8d9297).",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(50.09% 0.0114 252.9)",
            "contrast": "5.77:1 on paper, 5.42:1 on plate, 4.86:1 on plate-2 (AA)."
          }
        }
      },
      "disabled": {
        "$type": "color",
        "$value": "#8d9297",
        "$description": "Strictly restricted to non-interactive disabled controls and decorative hairlines; NEVER used for active legends or captions.",
        "$extensions": {
          "dev.blackboard.color": {
            "oklch": "oklch(65.74% 0.0094 248.0)",
            "contrast": "Exempt WCAG 1.4.3 disabled state only (2.56:1 on plate-2)."
          }
        }
      },
      "on-dark": {
        "primary": {
          "$type": "color",
          "$value": "#eef0f2",
          "$description": "Primary text and readouts on dark display, cap-dark, and field surfaces.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(95.42% 0.0034 247.9)",
              "contrast": "16.30:1 on display, 13.31:1 on cap-dark, 12.26:1 on field (AAA)."
            }
          }
        },
        "secondary": {
          "$type": "color",
          "$value": "#c6cbd1",
          "$description": "Secondary labels and metadata on dark display, cap-dark, and field surfaces.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(84.00% 0.0100 252.8)",
              "contrast": "11.41:1 on display, 9.32:1 on cap-dark, 8.58:1 on field (AAA)."
            }
          }
        },
        "muted": {
          "$type": "color",
          "$value": "#9ea4ab",
          "$description": "Muted captions and secondary legends on dark host chrome and field surfaces.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(71.60% 0.0123 252.1)",
              "contrast": "7.41:1 on display, 6.05:1 on cap-dark, 5.57:1 on field (AA+)."
            }
          }
        }
      }
    },
    "signal": {
      "navy": {
        "light": {
          "$type": "color",
          "$value": "#2b3550",
          "$description": "Restrained accent / selected / anchored identity signal on light plates.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(33.27% 0.0499 268.1)",
              "contrast": "9.89:1 on plate-2 (AAA)."
            }
          }
        },
        "dark": {
          "$type": "color",
          "$value": "#86a5ff",
          "$description": "Accent / anchored identity signal calibrated for dark display and field surfaces.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(73.63% 0.1354 268.5)",
              "contrast": "5.89:1 on field, 7.84:1 on display (AA/AAA)."
            }
          }
        }
      },
      "positive": {
        "light": {
          "$type": "color",
          "$value": "#1f6f4a",
          "$description": "Positive margin, verified state, or confirmed commitment signal on light plates.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(48.38% 0.0973 158.9)",
              "contrast": "4.98:1 on plate-2 (AA)."
            }
          }
        },
        "dark": {
          "$type": "color",
          "$value": "#67cf98",
          "$description": "Positive margin or verified telemetry signal on dark display and field surfaces.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(77.74% 0.1264 158.4)",
              "contrast": "7.30:1 on field, 9.71:1 on display (AAA)."
            }
          }
        }
      },
      "ochre": {
        "text": {
          "$type": "color",
          "$value": "#7c5d26",
          "$description": "Caution / proposal / trade-off text signal calibrated for WCAG AA on light plates.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(49.91% 0.0823 79.1)",
              "contrast": "4.95:1 on plate-2 (AA text)."
            }
          }
        },
        "mark": {
          "$type": "color",
          "$value": "#9e7d47",
          "$description": "Caution / movable bar / proposed fill graphical mark on light plates.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(60.95% 0.0826 78.6)",
              "contrast": "3.12:1 on plate-2 (AA graphical)."
            }
          }
        },
        "screen": {
          "$type": "color",
          "$value": "#f0c27a",
          "$description": "Caution / proposed readout signal on dark display, cap-dark, and field surfaces.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(83.93% 0.1042 77.8)",
              "contrast": "8.47:1 on field, 11.26:1 on display (AAA)."
            }
          }
        }
      },
      "orange": {
        "text": {
          "$type": "color",
          "$value": "#b83511",
          "$description": "Scarce critical / conflict / deadline-overrun text signal on light plates.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(52.32% 0.1733 34.9)",
              "contrast": "4.81:1 on plate-2 (AA text)."
            }
          }
        },
        "mark": {
          "$type": "color",
          "$value": "#ee5a32",
          "$description": "Scarce hardware orange mark/badge fill. MUST ALWAYS pair with ink.primary (#1a1c1e), NEVER white (#fff).",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(65.69% 0.1906 35.8)",
              "contrast": "3.10:1 on plate (AA graphical); ink.primary (#1a1c1e) on orange.mark is 5.00:1 (AA text)."
            }
          }
        },
        "screen": {
          "$type": "color",
          "$value": "#ff784f",
          "$description": "Scarce critical / live-focus readout signal on dark display and field surfaces.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(72.49% 0.1743 37.5)",
              "contrast": "5.37:1 on field, 7.14:1 on display (AA/AAA)."
            }
          }
        }
      }
    },
    "cat": {
      "k0": {
        "light": {
          "$type": "color",
          "$value": "#1a5aa4",
          "$description": "Categorical series 0 (CVD-safe blue) for light surfaces; paired with solid fill and circle glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(46.95% 0.1350 255.1)",
              "contrast": "5.62:1 on plate-2 (AA)."
            },
            "dev.blackboard.categorical": {
              "index": 0,
              "hatch": "solid",
              "glyph": "●",
              "glyphName": "circle"
            }
          }
        },
        "dark": {
          "$type": "color",
          "$value": "#70adfb",
          "$description": "Categorical series 0 (CVD-safe sky blue) for dark surfaces; paired with solid fill and circle glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(73.87% 0.1303 255.2)",
              "contrast": "6.04:1 on field (AA)."
            },
            "dev.blackboard.categorical": {
              "index": 0,
              "hatch": "solid",
              "glyph": "●",
              "glyphName": "circle"
            }
          }
        }
      },
      "k1": {
        "light": {
          "$type": "color",
          "$value": "#007654",
          "$description": "Categorical series 1 (CVD-safe teal-green) for light surfaces; paired with 45-deg diagonal hatch and triangle glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(50.12% 0.1057 164.8)",
              "contrast": "4.60:1 on plate-2 (AA)."
            },
            "dev.blackboard.categorical": {
              "index": 1,
              "hatch": "diagonal-45",
              "glyph": "▲",
              "glyphName": "triangle"
            }
          }
        },
        "dark": {
          "$type": "color",
          "$value": "#6ed5ab",
          "$description": "Categorical series 1 (CVD-safe mint-teal) for dark surfaces; paired with 45-deg diagonal hatch and triangle glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(79.93% 0.1149 164.9)",
              "contrast": "7.85:1 on field (AAA)."
            },
            "dev.blackboard.categorical": {
              "index": 1,
              "hatch": "diagonal-45",
              "glyph": "▲",
              "glyphName": "triangle"
            }
          }
        }
      },
      "k2": {
        "light": {
          "$type": "color",
          "$value": "#8c5c0d",
          "$description": "Categorical series 2 (CVD-safe amber-ochre) for light surfaces; paired with crosshatch and square glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(51.49% 0.1055 72.3)",
              "contrast": "4.68:1 on plate-2 (AA)."
            },
            "dev.blackboard.categorical": {
              "index": 2,
              "hatch": "crosshatch",
              "glyph": "■",
              "glyphName": "square"
            }
          }
        },
        "dark": {
          "$type": "color",
          "$value": "#f4c170",
          "$description": "Categorical series 2 (CVD-safe warm amber) for dark surfaces; paired with crosshatch and square glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(83.99% 0.1150 77.7)",
              "contrast": "8.47:1 on field (AAA)."
            },
            "dev.blackboard.categorical": {
              "index": 2,
              "hatch": "crosshatch",
              "glyph": "■",
              "glyphName": "square"
            }
          }
        }
      },
      "k3": {
        "light": {
          "$type": "color",
          "$value": "#78377c",
          "$description": "Categorical series 3 (CVD-safe plum-magenta) for light surfaces; paired with dot pattern and diamond glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(45.04% 0.1297 325.2)",
              "contrast": "6.49:1 on plate-2 (AA)."
            },
            "dev.blackboard.categorical": {
              "index": 3,
              "hatch": "dotted",
              "glyph": "◆",
              "glyphName": "diamond"
            }
          }
        },
        "dark": {
          "$type": "color",
          "$value": "#ca84ce",
          "$description": "Categorical series 3 (CVD-safe lilac-magenta) for dark surfaces; paired with dot pattern and diamond glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(71.02% 0.1297 324.9)",
              "contrast": "5.14:1 on field (AA)."
            },
            "dev.blackboard.categorical": {
              "index": 3,
              "hatch": "dotted",
              "glyph": "◆",
              "glyphName": "diamond"
            }
          }
        }
      },
      "k4": {
        "light": {
          "$type": "color",
          "$value": "#5f646a",
          "$description": "Neutral overflow / Other bucket (5th+ category folded into neutral) for light surfaces; paired with horizontal stripe and ring glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(50.09% 0.0114 252.9)",
              "contrast": "4.86:1 on plate-2 (AA)."
            },
            "dev.blackboard.categorical": {
              "index": 4,
              "hatch": "horizontal",
              "glyph": "○",
              "glyphName": "ring"
            }
          }
        },
        "dark": {
          "$type": "color",
          "$value": "#b4bac1",
          "$description": "Neutral overflow / Other bucket for dark surfaces; paired with horizontal stripe and ring glyph.",
          "$extensions": {
            "dev.blackboard.color": {
              "oklch": "oklch(78.63% 0.0120 252.1)",
              "contrast": "7.16:1 on field (AAA)."
            },
            "dev.blackboard.categorical": {
              "index": 4,
              "hatch": "horizontal",
              "glyph": "○",
              "glyphName": "ring"
            }
          }
        }
      }
    }
  },
  "space": {
    "none": {
      "$type": "dimension",
      "$value": "0px",
      "$description": "Zero spacing — flush seam or directly adjacent stacked parts."
    },
    "tight": {
      "$type": "dimension",
      "$value": "4px",
      "$description": "Tight spacing — closely bound label/value pairs, compact pips, inline chips."
    },
    "normal": {
      "$type": "dimension",
      "$value": "12px",
      "$description": "Standard spacing — default inter-control and inter-item rhythm inside plates."
    },
    "loose": {
      "$type": "dimension",
      "$value": "24px",
      "$description": "Generous editorial spacing — section breaks and primary Surround sheet breathing room."
    },
    "shell": {
      "topbar-height": {
        "$type": "dimension",
        "$value": "52px",
        "$description": "Fixed height of the top Unforgeable Host Chrome bar."
      },
      "chat-min": {
        "$type": "dimension",
        "$value": "600px",
        "$description": "Minimum comfortable reading width of the centre conversation shell on desktop."
      },
      "chat-max": {
        "$type": "dimension",
        "$value": "780px",
        "$description": "Maximum measure of the centre conversation shell."
      },
      "zone-gap": {
        "$type": "dimension",
        "$value": "14px",
        "$description": "Gap between peripheral sheets in Left and Right Surround zones."
      },
      "sheet-pad": {
        "$type": "dimension",
        "$value": "14px",
        "$description": "Internal padding of a standard Surround sheet plate."
      },
      "host-rail": {
        "$type": "dimension",
        "$value": "4px",
        "$description": "Reserved 4px left structural rail on Unforgeable Host Chrome elements."
      },
      "host-knurl": {
        "$type": "dimension",
        "$value": "3px",
        "$description": "Reserved 3px diagonal micro-knurl pattern pitch on Unforgeable Host Chrome."
      }
    }
  },
  "depth": {
    "flat": {
      "seam": {
        "$type": "dimension",
        "$value": "1px",
        "$description": "Hairline seam width in flat depth mode."
      },
      "lift": {
        "$type": "number",
        "$value": 0,
        "$description": "Zero shadow elevation multiplier in flat depth mode."
      },
      "hi": {
        "$type": "number",
        "$value": 0,
        "$description": "Zero specular edge highlight multiplier in flat depth mode."
      }
    },
    "standard": {
      "seam": {
        "$type": "dimension",
        "$value": "2px",
        "$description": "Default calibrated instrument seam width."
      },
      "lift": {
        "$type": "number",
        "$value": 1,
        "$description": "Default elevation shadow multiplier."
      },
      "hi": {
        "$type": "number",
        "$value": 1,
        "$description": "Default specular bevel highlight multiplier."
      }
    },
    "machined": {
      "seam": {
        "$type": "dimension",
        "$value": "3px",
        "$description": "Deep milled seam width in machined depth mode (plate stays #f3f4f5 and plate-2 stays #e6e8ea to preserve WCAG 2.1 AA contrast)."
      },
      "lift": {
        "$type": "number",
        "$value": 1.8,
        "$description": "Pronounced physical elevation shadow multiplier in machined depth mode (expresses depth via bevels and seams rather than darkening plate surfaces)."
      },
      "hi": {
        "$type": "number",
        "$value": 1.15,
        "$description": "Enhanced specular edge highlight multiplier in machined depth mode."
      }
    }
  },
  "typography": {
    "family": {
      "sans": {
        "$type": "fontFamily",
        "$value": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
        "$description": "Neutral neo-grotesque reading and UI sans-serif."
      },
      "mono": {
        "$type": "fontFamily",
        "$value": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
        "$description": "Tabular technical monospace for legends, units, provenance, and instrument readouts."
      }
    },
    "prose": {
      "chat": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.sans}",
          "fontSize": "15px",
          "fontWeight": 400,
          "lineHeight": 1.68,
          "letterSpacing": "0em"
        },
        "$description": "Measured conversational prose in the centre paper transcript."
      },
      "lead": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.sans}",
          "fontSize": "16.5px",
          "fontWeight": 400,
          "lineHeight": 1.5,
          "letterSpacing": "-0.01em"
        },
        "$description": "Opening thesis or executive lead sentence inside a surface."
      },
      "body": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.sans}",
          "fontSize": "14px",
          "fontWeight": 400,
          "lineHeight": 1.55,
          "letterSpacing": "0em"
        },
        "$description": "Standard surface body prose and table cell copy."
      },
      "small": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.sans}",
          "fontSize": "12.5px",
          "fontWeight": 400,
          "lineHeight": 1.45,
          "letterSpacing": "0em"
        },
        "$description": "Supporting notes, mitigations, and compact descriptions."
      }
    },
    "heading": {
      "1": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.sans}",
          "fontSize": "22px",
          "fontWeight": 600,
          "lineHeight": 1.25,
          "letterSpacing": "-0.025em"
        },
        "$description": "Primary view or sheet headline."
      },
      "2": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.sans}",
          "fontSize": "17px",
          "fontWeight": 600,
          "lineHeight": 1.3,
          "letterSpacing": "-0.015em"
        },
        "$description": "Region or section heading inside a surface."
      },
      "3": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.sans}",
          "fontSize": "14.5px",
          "fontWeight": 600,
          "lineHeight": 1.35,
          "letterSpacing": "-0.01em"
        },
        "$description": "Card title or sub-group heading."
      }
    },
    "legend": {
      "md": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.mono}",
          "fontSize": "10.5px",
          "fontWeight": 500,
          "lineHeight": 1.3,
          "letterSpacing": "0.11em"
        },
        "$description": "Minimum SVG/instrument axis, data label, and chip font size floor (10.5px)."
      },
      "sm": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.mono}",
          "fontSize": "9.5px",
          "fontWeight": 500,
          "lineHeight": 1.25,
          "letterSpacing": "0.12em"
        },
        "$description": "Absolute minimum mono legend floor for uppercase structural tags and turn indices (9.5px)."
      }
    },
    "metric": {
      "compact": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.mono}",
          "fontSize": "18px",
          "fontWeight": 600,
          "lineHeight": 1.1,
          "letterSpacing": "-0.02em"
        },
        "$description": "Tabular numeric readout inside compact sheet summaries."
      },
      "normal": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.mono}",
          "fontSize": "26px",
          "fontWeight": 600,
          "lineHeight": 1.05,
          "letterSpacing": "-0.025em"
        },
        "$description": "Standard metric KPI figure."
      },
      "large": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{typography.family.mono}",
          "fontSize": "36px",
          "fontWeight": 600,
          "lineHeight": 1,
          "letterSpacing": "-0.03em"
        },
        "$description": "Hero single-figure metric paired with a lead sentence."
      }
    }
  },
  "motion": {
    "ease": {
      "instrument": {
        "$type": "cubicBezier",
        "$value": [
          0.2,
          0.7,
          0.2,
          1
        ],
        "$description": "Crisp physical detent easing for faders, caps, and Surround sheet lift."
      },
      "ui": {
        "$type": "cubicBezier",
        "$value": [
          0.25,
          0.1,
          0.25,
          1
        ],
        "$description": "Standard UI fade and disclosure easing."
      }
    },
    "duration": {
      "press": {
        "$type": "duration",
        "$value": "90ms",
        "$description": "Tactile keycap press and immediate detent feedback."
      },
      "state": {
        "$type": "duration",
        "$value": "220ms",
        "$description": "Toggle, tab indicator, and compact/full state transition."
      },
      "reveal": {
        "$type": "duration",
        "$value": "380ms",
        "$description": "Drawer, rationale disclosure, and inline slip entrance."
      },
      "lift": {
        "$type": "duration",
        "$value": "820ms",
        "$description": "Signature functional lift from inline chat preview to Surround workspace slot."
      },
      "reduced": {
        "$type": "duration",
        "$value": "0ms",
        "$description": "Zero-duration override under prefers-reduced-motion or [data-motion=\"reduced\"]."
      }
    }
  },
  "radius": {
    "chassis": {
      "$type": "dimension",
      "$value": "12px",
      "$description": "Outer anodised aluminium chassis corner radius."
    },
    "chat": {
      "$type": "dimension",
      "$value": "26px",
      "$description": "Outer centre conversation shell bezel radius."
    },
    "screen": {
      "$type": "dimension",
      "$value": "21px",
      "$description": "Inner paper reading screen radius."
    },
    "grid": {
      "$type": "dimension",
      "$value": "6px",
      "$description": "Substrate recessed grid container radius."
    },
    "plate": {
      "$type": "dimension",
      "$value": "2px",
      "$description": "Sharp machined plate corner radius."
    },
    "cap": {
      "$type": "dimension",
      "$value": "3px",
      "$description": "Tactile keycap and fader handle radius."
    },
    "pill": {
      "$type": "dimension",
      "$value": "999px",
      "$description": "Full pill radius for linked chips and badges."
    }
  }
});

export const FLAT_TOKENS = Object.freeze({
  "color.surface.field": {
    "type": "color",
    "value": "#2a2c2f",
    "cssVar": "--bb-color-surface-field",
    "description": "Dark dotted Surround workspace backdrop behind peripheral sheets and centre chat.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(29.23% 0.0061 258.4)",
        "contrast": "Dark ground; ink.on-dark.primary achieves 12.26:1 (AAA)."
      }
    }
  },
  "color.surface.substrate": {
    "type": "color",
    "value": "#2d2f32",
    "cssVar": "--bb-color-surface-substrate",
    "description": "Recessed seam ground separating hardware-inspired instrument plates.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(30.44% 0.0061 258.4)",
        "contrast": "Structural seam divider beneath plates."
      }
    }
  },
  "color.surface.paper": {
    "type": "color",
    "value": "#fbfbfa",
    "cssVar": "--bb-color-surface-paper",
    "description": "Warm reading paper ground for the central conversation transcript.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(98.78% 0.0013 106.4)",
        "contrast": "Light reading ground; ink.primary achieves 16.51:1 (AAA)."
      }
    }
  },
  "color.surface.plate": {
    "type": "color",
    "value": "#f3f4f5",
    "cssVar": "--bb-color-surface-plate",
    "description": "Primary raised instrument plate surface for Surround sheets.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(96.67% 0.0017 247.8)",
        "contrast": "Light instrument ground; ink.primary achieves 15.52:1 (AAA)."
      }
    }
  },
  "color.surface.plate-2": {
    "type": "color",
    "value": "#e6e8ea",
    "cssVar": "--bb-color-surface-plate-2",
    "description": "Secondary recessed well and table header plate surface.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(93.00% 0.0035 247.9)",
        "contrast": "Worst-case light text ground; ink.muted achieves 4.86:1 (AA)."
      }
    }
  },
  "color.surface.plate-3": {
    "type": "color",
    "value": "#d6d9dc",
    "cssVar": "--bb-color-surface-plate-3",
    "description": "Deeply recessed fader grooves, meter tracks, and structural inset wells.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(88.38% 0.0053 247.9)",
        "contrast": "Non-text control track surface."
      }
    }
  },
  "color.surface.cap": {
    "type": "color",
    "value": "#fbfbfc",
    "cssVar": "--bb-color-surface-cap",
    "description": "Tactile raised keycap and fader cap face.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(98.84% 0.0013 286.4)",
        "contrast": "Light interactive cap; ink.primary achieves 16.57:1 (AAA)."
      }
    }
  },
  "color.surface.cap-dark": {
    "type": "color",
    "value": "#232629",
    "cssVar": "--bb-color-surface-cap-dark",
    "description": "Dark machined cap and Unforgeable Host Chrome secondary ground.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(26.68% 0.0071 248.1)",
        "contrast": "Dark chrome ground; ink.on-dark.primary achieves 13.31:1 (AAA)."
      }
    }
  },
  "color.surface.display": {
    "type": "color",
    "value": "#111315",
    "cssVar": "--bb-color-surface-display",
    "description": "Deep instrument LCD / glass display ground and primary Unforgeable Host Chrome bar.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(18.54% 0.0052 248.1)",
        "contrast": "Deepest dark ground; ink.on-dark.primary achieves 16.30:1 (AAA), glass achieves 12.05:1 (AAA)."
      }
    }
  },
  "color.surface.display-2": {
    "type": "color",
    "value": "#1a1d20",
    "cssVar": "--bb-color-surface-display-2",
    "description": "Dark bezel and elevated panel within instrument displays and host chrome.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(22.89% 0.0074 248.1)",
        "contrast": "Dark bezel ground; ink.on-dark.primary achieves 14.87:1 (AAA)."
      }
    }
  },
  "color.surface.glass": {
    "type": "color",
    "value": "#a9d6f2",
    "cssVar": "--bb-color-surface-glass",
    "description": "Phosphor-cyan readout accent reserved for dark instrument displays and host telemetry.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(85.36% 0.0612 235.8)",
        "contrast": "12.05:1 on display (#111315), 9.06:1 on field (#2a2c2f)."
      }
    }
  },
  "color.surface.alu": {
    "type": "color",
    "value": "#c2c5c8",
    "cssVar": "--bb-color-surface-alu",
    "description": "Anodised aluminium chassis perimeter framing instrument groups.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(82.20% 0.0054 247.9)",
        "contrast": "Structural chassis trim."
      }
    }
  },
  "color.surface.alu-hi": {
    "type": "color",
    "value": "#eceef0",
    "cssVar": "--bb-color-surface-alu-hi",
    "description": "Top specular chamfer highlight on anodised aluminium frames.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(94.82% 0.0034 247.9)",
        "contrast": "1px chamfer highlight."
      }
    }
  },
  "color.surface.alu-lo": {
    "type": "color",
    "value": "#8e9296",
    "cssVar": "--bb-color-surface-alu-lo",
    "description": "Bottom shadow chamfer on anodised aluminium frames.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(65.79% 0.0075 247.9)",
        "contrast": "1px chamfer shadow."
      }
    }
  },
  "color.surface.highlight": {
    "type": "color",
    "value": "#fff3c4",
    "cssVar": "--bb-color-surface-highlight",
    "description": "Warm temporary flash highlight for cross-highlighted turns and referenced entities.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(96.21% 0.0619 95.4)",
        "contrast": "ink.primary achieves 15.53:1 (AAA) on highlight."
      }
    }
  },
  "color.ink.primary": {
    "type": "color",
    "value": "#1a1c1e",
    "cssVar": "--bb-color-ink-primary",
    "description": "Primary body, heading, and figure ink on light paper and plate surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(22.52% 0.0049 248.0)",
        "contrast": "16.51:1 on paper, 15.52:1 on plate, 13.91:1 on plate-2, 5.00:1 on orange.mark."
      }
    }
  },
  "color.ink.secondary": {
    "type": "color",
    "value": "#4c5156",
    "cssVar": "--bb-color-ink-secondary",
    "description": "Secondary prose, subheadings, and supporting metadata on light surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(43.22% 0.0105 248.1)",
        "contrast": "7.74:1 on paper, 7.28:1 on plate, 6.53:1 on plate-2 (AA/AAA)."
      }
    }
  },
  "color.ink.muted": {
    "type": "color",
    "value": "#5f646a",
    "cssVar": "--bb-color-ink-muted",
    "description": "Minimum-contrast WCAG AA muted ink for mono legends, units, and timestamps on light surfaces (replaces failing #8d9297).",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(50.09% 0.0114 252.9)",
        "contrast": "5.77:1 on paper, 5.42:1 on plate, 4.86:1 on plate-2 (AA)."
      }
    }
  },
  "color.ink.disabled": {
    "type": "color",
    "value": "#8d9297",
    "cssVar": "--bb-color-ink-disabled",
    "description": "Strictly restricted to non-interactive disabled controls and decorative hairlines; NEVER used for active legends or captions.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(65.74% 0.0094 248.0)",
        "contrast": "Exempt WCAG 1.4.3 disabled state only (2.56:1 on plate-2)."
      }
    }
  },
  "color.ink.on-dark.primary": {
    "type": "color",
    "value": "#eef0f2",
    "cssVar": "--bb-color-ink-on-dark-primary",
    "description": "Primary text and readouts on dark display, cap-dark, and field surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(95.42% 0.0034 247.9)",
        "contrast": "16.30:1 on display, 13.31:1 on cap-dark, 12.26:1 on field (AAA)."
      }
    }
  },
  "color.ink.on-dark.secondary": {
    "type": "color",
    "value": "#c6cbd1",
    "cssVar": "--bb-color-ink-on-dark-secondary",
    "description": "Secondary labels and metadata on dark display, cap-dark, and field surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(84.00% 0.0100 252.8)",
        "contrast": "11.41:1 on display, 9.32:1 on cap-dark, 8.58:1 on field (AAA)."
      }
    }
  },
  "color.ink.on-dark.muted": {
    "type": "color",
    "value": "#9ea4ab",
    "cssVar": "--bb-color-ink-on-dark-muted",
    "description": "Muted captions and secondary legends on dark host chrome and field surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(71.60% 0.0123 252.1)",
        "contrast": "7.41:1 on display, 6.05:1 on cap-dark, 5.57:1 on field (AA+)."
      }
    }
  },
  "color.signal.navy.light": {
    "type": "color",
    "value": "#2b3550",
    "cssVar": "--bb-color-signal-navy-light",
    "description": "Restrained accent / selected / anchored identity signal on light plates.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(33.27% 0.0499 268.1)",
        "contrast": "9.89:1 on plate-2 (AAA)."
      }
    }
  },
  "color.signal.navy.dark": {
    "type": "color",
    "value": "#86a5ff",
    "cssVar": "--bb-color-signal-navy-dark",
    "description": "Accent / anchored identity signal calibrated for dark display and field surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(73.63% 0.1354 268.5)",
        "contrast": "5.89:1 on field, 7.84:1 on display (AA/AAA)."
      }
    }
  },
  "color.signal.positive.light": {
    "type": "color",
    "value": "#1f6f4a",
    "cssVar": "--bb-color-signal-positive-light",
    "description": "Positive margin, verified state, or confirmed commitment signal on light plates.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(48.38% 0.0973 158.9)",
        "contrast": "4.98:1 on plate-2 (AA)."
      }
    }
  },
  "color.signal.positive.dark": {
    "type": "color",
    "value": "#67cf98",
    "cssVar": "--bb-color-signal-positive-dark",
    "description": "Positive margin or verified telemetry signal on dark display and field surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(77.74% 0.1264 158.4)",
        "contrast": "7.30:1 on field, 9.71:1 on display (AAA)."
      }
    }
  },
  "color.signal.ochre.text": {
    "type": "color",
    "value": "#7c5d26",
    "cssVar": "--bb-color-signal-ochre-text",
    "description": "Caution / proposal / trade-off text signal calibrated for WCAG AA on light plates.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(49.91% 0.0823 79.1)",
        "contrast": "4.95:1 on plate-2 (AA text)."
      }
    }
  },
  "color.signal.ochre.mark": {
    "type": "color",
    "value": "#9e7d47",
    "cssVar": "--bb-color-signal-ochre-mark",
    "description": "Caution / movable bar / proposed fill graphical mark on light plates.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(60.95% 0.0826 78.6)",
        "contrast": "3.12:1 on plate-2 (AA graphical)."
      }
    }
  },
  "color.signal.ochre.screen": {
    "type": "color",
    "value": "#f0c27a",
    "cssVar": "--bb-color-signal-ochre-screen",
    "description": "Caution / proposed readout signal on dark display, cap-dark, and field surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(83.93% 0.1042 77.8)",
        "contrast": "8.47:1 on field, 11.26:1 on display (AAA)."
      }
    }
  },
  "color.signal.orange.text": {
    "type": "color",
    "value": "#b83511",
    "cssVar": "--bb-color-signal-orange-text",
    "description": "Scarce critical / conflict / deadline-overrun text signal on light plates.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(52.32% 0.1733 34.9)",
        "contrast": "4.81:1 on plate-2 (AA text)."
      }
    }
  },
  "color.signal.orange.mark": {
    "type": "color",
    "value": "#ee5a32",
    "cssVar": "--bb-color-signal-orange-mark",
    "description": "Scarce hardware orange mark/badge fill. MUST ALWAYS pair with ink.primary (#1a1c1e), NEVER white (#fff).",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(65.69% 0.1906 35.8)",
        "contrast": "3.10:1 on plate (AA graphical); ink.primary (#1a1c1e) on orange.mark is 5.00:1 (AA text)."
      }
    }
  },
  "color.signal.orange.screen": {
    "type": "color",
    "value": "#ff784f",
    "cssVar": "--bb-color-signal-orange-screen",
    "description": "Scarce critical / live-focus readout signal on dark display and field surfaces.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(72.49% 0.1743 37.5)",
        "contrast": "5.37:1 on field, 7.14:1 on display (AA/AAA)."
      }
    }
  },
  "color.cat.k0.light": {
    "type": "color",
    "value": "#1a5aa4",
    "cssVar": "--bb-color-cat-k0-light",
    "description": "Categorical series 0 (CVD-safe blue) for light surfaces; paired with solid fill and circle glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(46.95% 0.1350 255.1)",
        "contrast": "5.62:1 on plate-2 (AA)."
      },
      "dev.blackboard.categorical": {
        "index": 0,
        "hatch": "solid",
        "glyph": "●",
        "glyphName": "circle"
      }
    }
  },
  "color.cat.k0.dark": {
    "type": "color",
    "value": "#70adfb",
    "cssVar": "--bb-color-cat-k0-dark",
    "description": "Categorical series 0 (CVD-safe sky blue) for dark surfaces; paired with solid fill and circle glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(73.87% 0.1303 255.2)",
        "contrast": "6.04:1 on field (AA)."
      },
      "dev.blackboard.categorical": {
        "index": 0,
        "hatch": "solid",
        "glyph": "●",
        "glyphName": "circle"
      }
    }
  },
  "color.cat.k1.light": {
    "type": "color",
    "value": "#007654",
    "cssVar": "--bb-color-cat-k1-light",
    "description": "Categorical series 1 (CVD-safe teal-green) for light surfaces; paired with 45-deg diagonal hatch and triangle glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(50.12% 0.1057 164.8)",
        "contrast": "4.60:1 on plate-2 (AA)."
      },
      "dev.blackboard.categorical": {
        "index": 1,
        "hatch": "diagonal-45",
        "glyph": "▲",
        "glyphName": "triangle"
      }
    }
  },
  "color.cat.k1.dark": {
    "type": "color",
    "value": "#6ed5ab",
    "cssVar": "--bb-color-cat-k1-dark",
    "description": "Categorical series 1 (CVD-safe mint-teal) for dark surfaces; paired with 45-deg diagonal hatch and triangle glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(79.93% 0.1149 164.9)",
        "contrast": "7.85:1 on field (AAA)."
      },
      "dev.blackboard.categorical": {
        "index": 1,
        "hatch": "diagonal-45",
        "glyph": "▲",
        "glyphName": "triangle"
      }
    }
  },
  "color.cat.k2.light": {
    "type": "color",
    "value": "#8c5c0d",
    "cssVar": "--bb-color-cat-k2-light",
    "description": "Categorical series 2 (CVD-safe amber-ochre) for light surfaces; paired with crosshatch and square glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(51.49% 0.1055 72.3)",
        "contrast": "4.68:1 on plate-2 (AA)."
      },
      "dev.blackboard.categorical": {
        "index": 2,
        "hatch": "crosshatch",
        "glyph": "■",
        "glyphName": "square"
      }
    }
  },
  "color.cat.k2.dark": {
    "type": "color",
    "value": "#f4c170",
    "cssVar": "--bb-color-cat-k2-dark",
    "description": "Categorical series 2 (CVD-safe warm amber) for dark surfaces; paired with crosshatch and square glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(83.99% 0.1150 77.7)",
        "contrast": "8.47:1 on field (AAA)."
      },
      "dev.blackboard.categorical": {
        "index": 2,
        "hatch": "crosshatch",
        "glyph": "■",
        "glyphName": "square"
      }
    }
  },
  "color.cat.k3.light": {
    "type": "color",
    "value": "#78377c",
    "cssVar": "--bb-color-cat-k3-light",
    "description": "Categorical series 3 (CVD-safe plum-magenta) for light surfaces; paired with dot pattern and diamond glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(45.04% 0.1297 325.2)",
        "contrast": "6.49:1 on plate-2 (AA)."
      },
      "dev.blackboard.categorical": {
        "index": 3,
        "hatch": "dotted",
        "glyph": "◆",
        "glyphName": "diamond"
      }
    }
  },
  "color.cat.k3.dark": {
    "type": "color",
    "value": "#ca84ce",
    "cssVar": "--bb-color-cat-k3-dark",
    "description": "Categorical series 3 (CVD-safe lilac-magenta) for dark surfaces; paired with dot pattern and diamond glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(71.02% 0.1297 324.9)",
        "contrast": "5.14:1 on field (AA)."
      },
      "dev.blackboard.categorical": {
        "index": 3,
        "hatch": "dotted",
        "glyph": "◆",
        "glyphName": "diamond"
      }
    }
  },
  "color.cat.k4.light": {
    "type": "color",
    "value": "#5f646a",
    "cssVar": "--bb-color-cat-k4-light",
    "description": "Neutral overflow / Other bucket (5th+ category folded into neutral) for light surfaces; paired with horizontal stripe and ring glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(50.09% 0.0114 252.9)",
        "contrast": "4.86:1 on plate-2 (AA)."
      },
      "dev.blackboard.categorical": {
        "index": 4,
        "hatch": "horizontal",
        "glyph": "○",
        "glyphName": "ring"
      }
    }
  },
  "color.cat.k4.dark": {
    "type": "color",
    "value": "#b4bac1",
    "cssVar": "--bb-color-cat-k4-dark",
    "description": "Neutral overflow / Other bucket for dark surfaces; paired with horizontal stripe and ring glyph.",
    "extensions": {
      "dev.blackboard.color": {
        "oklch": "oklch(78.63% 0.0120 252.1)",
        "contrast": "7.16:1 on field (AAA)."
      },
      "dev.blackboard.categorical": {
        "index": 4,
        "hatch": "horizontal",
        "glyph": "○",
        "glyphName": "ring"
      }
    }
  },
  "space.none": {
    "type": "dimension",
    "value": "0px",
    "cssVar": "--bb-space-none",
    "description": "Zero spacing — flush seam or directly adjacent stacked parts.",
    "extensions": {}
  },
  "space.tight": {
    "type": "dimension",
    "value": "4px",
    "cssVar": "--bb-space-tight",
    "description": "Tight spacing — closely bound label/value pairs, compact pips, inline chips.",
    "extensions": {}
  },
  "space.normal": {
    "type": "dimension",
    "value": "12px",
    "cssVar": "--bb-space-normal",
    "description": "Standard spacing — default inter-control and inter-item rhythm inside plates.",
    "extensions": {}
  },
  "space.loose": {
    "type": "dimension",
    "value": "24px",
    "cssVar": "--bb-space-loose",
    "description": "Generous editorial spacing — section breaks and primary Surround sheet breathing room.",
    "extensions": {}
  },
  "space.shell.topbar-height": {
    "type": "dimension",
    "value": "52px",
    "cssVar": "--bb-space-shell-topbar-height",
    "description": "Fixed height of the top Unforgeable Host Chrome bar.",
    "extensions": {}
  },
  "space.shell.chat-min": {
    "type": "dimension",
    "value": "600px",
    "cssVar": "--bb-space-shell-chat-min",
    "description": "Minimum comfortable reading width of the centre conversation shell on desktop.",
    "extensions": {}
  },
  "space.shell.chat-max": {
    "type": "dimension",
    "value": "780px",
    "cssVar": "--bb-space-shell-chat-max",
    "description": "Maximum measure of the centre conversation shell.",
    "extensions": {}
  },
  "space.shell.zone-gap": {
    "type": "dimension",
    "value": "14px",
    "cssVar": "--bb-space-shell-zone-gap",
    "description": "Gap between peripheral sheets in Left and Right Surround zones.",
    "extensions": {}
  },
  "space.shell.sheet-pad": {
    "type": "dimension",
    "value": "14px",
    "cssVar": "--bb-space-shell-sheet-pad",
    "description": "Internal padding of a standard Surround sheet plate.",
    "extensions": {}
  },
  "space.shell.host-rail": {
    "type": "dimension",
    "value": "4px",
    "cssVar": "--bb-space-shell-host-rail",
    "description": "Reserved 4px left structural rail on Unforgeable Host Chrome elements.",
    "extensions": {}
  },
  "space.shell.host-knurl": {
    "type": "dimension",
    "value": "3px",
    "cssVar": "--bb-space-shell-host-knurl",
    "description": "Reserved 3px diagonal micro-knurl pattern pitch on Unforgeable Host Chrome.",
    "extensions": {}
  },
  "depth.flat.seam": {
    "type": "dimension",
    "value": "1px",
    "cssVar": "--bb-depth-flat-seam",
    "description": "Hairline seam width in flat depth mode.",
    "extensions": {}
  },
  "depth.flat.lift": {
    "type": "number",
    "value": 0,
    "cssVar": "--bb-depth-flat-lift",
    "description": "Zero shadow elevation multiplier in flat depth mode.",
    "extensions": {}
  },
  "depth.flat.hi": {
    "type": "number",
    "value": 0,
    "cssVar": "--bb-depth-flat-hi",
    "description": "Zero specular edge highlight multiplier in flat depth mode.",
    "extensions": {}
  },
  "depth.standard.seam": {
    "type": "dimension",
    "value": "2px",
    "cssVar": "--bb-depth-standard-seam",
    "description": "Default calibrated instrument seam width.",
    "extensions": {}
  },
  "depth.standard.lift": {
    "type": "number",
    "value": 1,
    "cssVar": "--bb-depth-standard-lift",
    "description": "Default elevation shadow multiplier.",
    "extensions": {}
  },
  "depth.standard.hi": {
    "type": "number",
    "value": 1,
    "cssVar": "--bb-depth-standard-hi",
    "description": "Default specular bevel highlight multiplier.",
    "extensions": {}
  },
  "depth.machined.seam": {
    "type": "dimension",
    "value": "3px",
    "cssVar": "--bb-depth-machined-seam",
    "description": "Deep milled seam width in machined depth mode (plate stays #f3f4f5 and plate-2 stays #e6e8ea to preserve WCAG 2.1 AA contrast).",
    "extensions": {}
  },
  "depth.machined.lift": {
    "type": "number",
    "value": 1.8,
    "cssVar": "--bb-depth-machined-lift",
    "description": "Pronounced physical elevation shadow multiplier in machined depth mode (expresses depth via bevels and seams rather than darkening plate surfaces).",
    "extensions": {}
  },
  "depth.machined.hi": {
    "type": "number",
    "value": 1.15,
    "cssVar": "--bb-depth-machined-hi",
    "description": "Enhanced specular edge highlight multiplier in machined depth mode.",
    "extensions": {}
  },
  "typography.family.sans": {
    "type": "fontFamily",
    "value": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
    "cssVar": "--bb-typography-family-sans",
    "description": "Neutral neo-grotesque reading and UI sans-serif.",
    "extensions": {}
  },
  "typography.family.mono": {
    "type": "fontFamily",
    "value": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
    "cssVar": "--bb-typography-family-mono",
    "description": "Tabular technical monospace for legends, units, provenance, and instrument readouts.",
    "extensions": {}
  },
  "typography.prose.chat": {
    "type": "typography",
    "value": {
      "fontFamily": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
      "fontSize": "15px",
      "fontWeight": 400,
      "lineHeight": 1.68,
      "letterSpacing": "0em"
    },
    "cssVar": "--bb-typography-prose-chat",
    "description": "Measured conversational prose in the centre paper transcript.",
    "extensions": {}
  },
  "typography.prose.lead": {
    "type": "typography",
    "value": {
      "fontFamily": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
      "fontSize": "16.5px",
      "fontWeight": 400,
      "lineHeight": 1.5,
      "letterSpacing": "-0.01em"
    },
    "cssVar": "--bb-typography-prose-lead",
    "description": "Opening thesis or executive lead sentence inside a surface.",
    "extensions": {}
  },
  "typography.prose.body": {
    "type": "typography",
    "value": {
      "fontFamily": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
      "fontSize": "14px",
      "fontWeight": 400,
      "lineHeight": 1.55,
      "letterSpacing": "0em"
    },
    "cssVar": "--bb-typography-prose-body",
    "description": "Standard surface body prose and table cell copy.",
    "extensions": {}
  },
  "typography.prose.small": {
    "type": "typography",
    "value": {
      "fontFamily": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
      "fontSize": "12.5px",
      "fontWeight": 400,
      "lineHeight": 1.45,
      "letterSpacing": "0em"
    },
    "cssVar": "--bb-typography-prose-small",
    "description": "Supporting notes, mitigations, and compact descriptions.",
    "extensions": {}
  },
  "typography.heading.1": {
    "type": "typography",
    "value": {
      "fontFamily": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
      "fontSize": "22px",
      "fontWeight": 600,
      "lineHeight": 1.25,
      "letterSpacing": "-0.025em"
    },
    "cssVar": "--bb-typography-heading-1",
    "description": "Primary view or sheet headline.",
    "extensions": {}
  },
  "typography.heading.2": {
    "type": "typography",
    "value": {
      "fontFamily": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
      "fontSize": "17px",
      "fontWeight": 600,
      "lineHeight": 1.3,
      "letterSpacing": "-0.015em"
    },
    "cssVar": "--bb-typography-heading-2",
    "description": "Region or section heading inside a surface.",
    "extensions": {}
  },
  "typography.heading.3": {
    "type": "typography",
    "value": {
      "fontFamily": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
      "fontSize": "14.5px",
      "fontWeight": 600,
      "lineHeight": 1.35,
      "letterSpacing": "-0.01em"
    },
    "cssVar": "--bb-typography-heading-3",
    "description": "Card title or sub-group heading.",
    "extensions": {}
  },
  "typography.legend.md": {
    "type": "typography",
    "value": {
      "fontFamily": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
      "fontSize": "10.5px",
      "fontWeight": 500,
      "lineHeight": 1.3,
      "letterSpacing": "0.11em"
    },
    "cssVar": "--bb-typography-legend-md",
    "description": "Minimum SVG/instrument axis, data label, and chip font size floor (10.5px).",
    "extensions": {}
  },
  "typography.legend.sm": {
    "type": "typography",
    "value": {
      "fontFamily": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
      "fontSize": "9.5px",
      "fontWeight": 500,
      "lineHeight": 1.25,
      "letterSpacing": "0.12em"
    },
    "cssVar": "--bb-typography-legend-sm",
    "description": "Absolute minimum mono legend floor for uppercase structural tags and turn indices (9.5px).",
    "extensions": {}
  },
  "typography.metric.compact": {
    "type": "typography",
    "value": {
      "fontFamily": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
      "fontSize": "18px",
      "fontWeight": 600,
      "lineHeight": 1.1,
      "letterSpacing": "-0.02em"
    },
    "cssVar": "--bb-typography-metric-compact",
    "description": "Tabular numeric readout inside compact sheet summaries.",
    "extensions": {}
  },
  "typography.metric.normal": {
    "type": "typography",
    "value": {
      "fontFamily": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
      "fontSize": "26px",
      "fontWeight": 600,
      "lineHeight": 1.05,
      "letterSpacing": "-0.025em"
    },
    "cssVar": "--bb-typography-metric-normal",
    "description": "Standard metric KPI figure.",
    "extensions": {}
  },
  "typography.metric.large": {
    "type": "typography",
    "value": {
      "fontFamily": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
      "fontSize": "36px",
      "fontWeight": 600,
      "lineHeight": 1,
      "letterSpacing": "-0.03em"
    },
    "cssVar": "--bb-typography-metric-large",
    "description": "Hero single-figure metric paired with a lead sentence.",
    "extensions": {}
  },
  "motion.ease.instrument": {
    "type": "cubicBezier",
    "value": [
      0.2,
      0.7,
      0.2,
      1
    ],
    "cssVar": "--bb-motion-ease-instrument",
    "description": "Crisp physical detent easing for faders, caps, and Surround sheet lift.",
    "extensions": {}
  },
  "motion.ease.ui": {
    "type": "cubicBezier",
    "value": [
      0.25,
      0.1,
      0.25,
      1
    ],
    "cssVar": "--bb-motion-ease-ui",
    "description": "Standard UI fade and disclosure easing.",
    "extensions": {}
  },
  "motion.duration.press": {
    "type": "duration",
    "value": "90ms",
    "cssVar": "--bb-motion-duration-press",
    "description": "Tactile keycap press and immediate detent feedback.",
    "extensions": {}
  },
  "motion.duration.state": {
    "type": "duration",
    "value": "220ms",
    "cssVar": "--bb-motion-duration-state",
    "description": "Toggle, tab indicator, and compact/full state transition.",
    "extensions": {}
  },
  "motion.duration.reveal": {
    "type": "duration",
    "value": "380ms",
    "cssVar": "--bb-motion-duration-reveal",
    "description": "Drawer, rationale disclosure, and inline slip entrance.",
    "extensions": {}
  },
  "motion.duration.lift": {
    "type": "duration",
    "value": "820ms",
    "cssVar": "--bb-motion-duration-lift",
    "description": "Signature functional lift from inline chat preview to Surround workspace slot.",
    "extensions": {}
  },
  "motion.duration.reduced": {
    "type": "duration",
    "value": "0ms",
    "cssVar": "--bb-motion-duration-reduced",
    "description": "Zero-duration override under prefers-reduced-motion or [data-motion=\"reduced\"].",
    "extensions": {}
  },
  "radius.chassis": {
    "type": "dimension",
    "value": "12px",
    "cssVar": "--bb-radius-chassis",
    "description": "Outer anodised aluminium chassis corner radius.",
    "extensions": {}
  },
  "radius.chat": {
    "type": "dimension",
    "value": "26px",
    "cssVar": "--bb-radius-chat",
    "description": "Outer centre conversation shell bezel radius.",
    "extensions": {}
  },
  "radius.screen": {
    "type": "dimension",
    "value": "21px",
    "cssVar": "--bb-radius-screen",
    "description": "Inner paper reading screen radius.",
    "extensions": {}
  },
  "radius.grid": {
    "type": "dimension",
    "value": "6px",
    "cssVar": "--bb-radius-grid",
    "description": "Substrate recessed grid container radius.",
    "extensions": {}
  },
  "radius.plate": {
    "type": "dimension",
    "value": "2px",
    "cssVar": "--bb-radius-plate",
    "description": "Sharp machined plate corner radius.",
    "extensions": {}
  },
  "radius.cap": {
    "type": "dimension",
    "value": "3px",
    "cssVar": "--bb-radius-cap",
    "description": "Tactile keycap and fader handle radius.",
    "extensions": {}
  },
  "radius.pill": {
    "type": "dimension",
    "value": "999px",
    "cssVar": "--bb-radius-pill",
    "description": "Full pill radius for linked chips and badges.",
    "extensions": {}
  }
});

export const CSS_VARS = Object.freeze({
  "--bb-color-surface-field": "#2a2c2f",
  "--bb-color-surface-substrate": "#2d2f32",
  "--bb-color-surface-paper": "#fbfbfa",
  "--bb-color-surface-plate": "#f3f4f5",
  "--bb-color-surface-plate-2": "#e6e8ea",
  "--bb-color-surface-plate-3": "#d6d9dc",
  "--bb-color-surface-cap": "#fbfbfc",
  "--bb-color-surface-cap-dark": "#232629",
  "--bb-color-surface-display": "#111315",
  "--bb-color-surface-display-2": "#1a1d20",
  "--bb-color-surface-glass": "#a9d6f2",
  "--bb-color-surface-alu": "#c2c5c8",
  "--bb-color-surface-alu-hi": "#eceef0",
  "--bb-color-surface-alu-lo": "#8e9296",
  "--bb-color-surface-highlight": "#fff3c4",
  "--bb-color-ink-primary": "#1a1c1e",
  "--bb-color-ink-secondary": "#4c5156",
  "--bb-color-ink-muted": "#5f646a",
  "--bb-color-ink-disabled": "#8d9297",
  "--bb-color-ink-on-dark-primary": "#eef0f2",
  "--bb-color-ink-on-dark-secondary": "#c6cbd1",
  "--bb-color-ink-on-dark-muted": "#9ea4ab",
  "--bb-color-signal-navy-light": "#2b3550",
  "--bb-color-signal-navy-dark": "#86a5ff",
  "--bb-color-signal-positive-light": "#1f6f4a",
  "--bb-color-signal-positive-dark": "#67cf98",
  "--bb-color-signal-ochre-text": "#7c5d26",
  "--bb-color-signal-ochre-mark": "#9e7d47",
  "--bb-color-signal-ochre-screen": "#f0c27a",
  "--bb-color-signal-orange-text": "#b83511",
  "--bb-color-signal-orange-mark": "#ee5a32",
  "--bb-color-signal-orange-screen": "#ff784f",
  "--bb-color-cat-k0-light": "#1a5aa4",
  "--bb-color-cat-k0-dark": "#70adfb",
  "--bb-color-cat-k1-light": "#007654",
  "--bb-color-cat-k1-dark": "#6ed5ab",
  "--bb-color-cat-k2-light": "#8c5c0d",
  "--bb-color-cat-k2-dark": "#f4c170",
  "--bb-color-cat-k3-light": "#78377c",
  "--bb-color-cat-k3-dark": "#ca84ce",
  "--bb-color-cat-k4-light": "#5f646a",
  "--bb-color-cat-k4-dark": "#b4bac1",
  "--bb-space-none": "0px",
  "--bb-space-tight": "4px",
  "--bb-space-normal": "12px",
  "--bb-space-loose": "24px",
  "--bb-space-shell-topbar-height": "52px",
  "--bb-space-shell-chat-min": "600px",
  "--bb-space-shell-chat-max": "780px",
  "--bb-space-shell-zone-gap": "14px",
  "--bb-space-shell-sheet-pad": "14px",
  "--bb-space-shell-host-rail": "4px",
  "--bb-space-shell-host-knurl": "3px",
  "--bb-depth-flat-seam": "1px",
  "--bb-depth-flat-lift": "0",
  "--bb-depth-flat-hi": "0",
  "--bb-depth-standard-seam": "2px",
  "--bb-depth-standard-lift": "1",
  "--bb-depth-standard-hi": "1",
  "--bb-depth-machined-seam": "3px",
  "--bb-depth-machined-lift": "1.8",
  "--bb-depth-machined-hi": "1.15",
  "--bb-typography-family-sans": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
  "--bb-typography-family-mono": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
  "--bb-typography-prose-chat-family": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
  "--bb-typography-prose-chat-size": "15px",
  "--bb-typography-prose-chat-weight": "400",
  "--bb-typography-prose-chat-line-height": "1.68",
  "--bb-typography-prose-chat-letter-spacing": "0em",
  "--bb-typography-prose-lead-family": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
  "--bb-typography-prose-lead-size": "16.5px",
  "--bb-typography-prose-lead-weight": "400",
  "--bb-typography-prose-lead-line-height": "1.5",
  "--bb-typography-prose-lead-letter-spacing": "-0.01em",
  "--bb-typography-prose-body-family": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
  "--bb-typography-prose-body-size": "14px",
  "--bb-typography-prose-body-weight": "400",
  "--bb-typography-prose-body-line-height": "1.55",
  "--bb-typography-prose-body-letter-spacing": "0em",
  "--bb-typography-prose-small-family": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
  "--bb-typography-prose-small-size": "12.5px",
  "--bb-typography-prose-small-weight": "400",
  "--bb-typography-prose-small-line-height": "1.45",
  "--bb-typography-prose-small-letter-spacing": "0em",
  "--bb-typography-heading-1-family": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
  "--bb-typography-heading-1-size": "22px",
  "--bb-typography-heading-1-weight": "600",
  "--bb-typography-heading-1-line-height": "1.25",
  "--bb-typography-heading-1-letter-spacing": "-0.025em",
  "--bb-typography-heading-2-family": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
  "--bb-typography-heading-2-size": "17px",
  "--bb-typography-heading-2-weight": "600",
  "--bb-typography-heading-2-line-height": "1.3",
  "--bb-typography-heading-2-letter-spacing": "-0.015em",
  "--bb-typography-heading-3-family": "\"Helvetica Neue\", Helvetica, Arial, system-ui, sans-serif",
  "--bb-typography-heading-3-size": "14.5px",
  "--bb-typography-heading-3-weight": "600",
  "--bb-typography-heading-3-line-height": "1.35",
  "--bb-typography-heading-3-letter-spacing": "-0.01em",
  "--bb-typography-legend-md-family": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
  "--bb-typography-legend-md-size": "10.5px",
  "--bb-typography-legend-md-weight": "500",
  "--bb-typography-legend-md-line-height": "1.3",
  "--bb-typography-legend-md-letter-spacing": "0.11em",
  "--bb-typography-legend-sm-family": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
  "--bb-typography-legend-sm-size": "9.5px",
  "--bb-typography-legend-sm-weight": "500",
  "--bb-typography-legend-sm-line-height": "1.25",
  "--bb-typography-legend-sm-letter-spacing": "0.12em",
  "--bb-typography-metric-compact-family": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
  "--bb-typography-metric-compact-size": "18px",
  "--bb-typography-metric-compact-weight": "600",
  "--bb-typography-metric-compact-line-height": "1.1",
  "--bb-typography-metric-compact-letter-spacing": "-0.02em",
  "--bb-typography-metric-normal-family": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
  "--bb-typography-metric-normal-size": "26px",
  "--bb-typography-metric-normal-weight": "600",
  "--bb-typography-metric-normal-line-height": "1.05",
  "--bb-typography-metric-normal-letter-spacing": "-0.025em",
  "--bb-typography-metric-large-family": "ui-monospace, \"SF Mono\", Menlo, Consolas, monospace",
  "--bb-typography-metric-large-size": "36px",
  "--bb-typography-metric-large-weight": "600",
  "--bb-typography-metric-large-line-height": "1",
  "--bb-typography-metric-large-letter-spacing": "-0.03em",
  "--bb-motion-ease-instrument": "cubic-bezier(0.2, 0.7, 0.2, 1)",
  "--bb-motion-ease-ui": "cubic-bezier(0.25, 0.1, 0.25, 1)",
  "--bb-motion-duration-press": "90ms",
  "--bb-motion-duration-state": "220ms",
  "--bb-motion-duration-reveal": "380ms",
  "--bb-motion-duration-lift": "820ms",
  "--bb-motion-duration-reduced": "0ms",
  "--bb-radius-chassis": "12px",
  "--bb-radius-chat": "26px",
  "--bb-radius-screen": "21px",
  "--bb-radius-grid": "6px",
  "--bb-radius-plate": "2px",
  "--bb-radius-cap": "3px",
  "--bb-radius-pill": "999px"
});

export const CATEGORICAL_RAMP = Object.freeze([
  {
    "id": "k0",
    "index": 0,
    "light": "#1a5aa4",
    "dark": "#70adfb",
    "hatch": "solid",
    "glyph": "●",
    "glyphName": "circle",
    "oklchLight": "oklch(46.95% 0.1350 255.1)",
    "oklchDark": "oklch(73.87% 0.1303 255.2)"
  },
  {
    "id": "k1",
    "index": 1,
    "light": "#007654",
    "dark": "#6ed5ab",
    "hatch": "diagonal-45",
    "glyph": "▲",
    "glyphName": "triangle",
    "oklchLight": "oklch(50.12% 0.1057 164.8)",
    "oklchDark": "oklch(79.93% 0.1149 164.9)"
  },
  {
    "id": "k2",
    "index": 2,
    "light": "#8c5c0d",
    "dark": "#f4c170",
    "hatch": "crosshatch",
    "glyph": "■",
    "glyphName": "square",
    "oklchLight": "oklch(51.49% 0.1055 72.3)",
    "oklchDark": "oklch(83.99% 0.1150 77.7)"
  },
  {
    "id": "k3",
    "index": 3,
    "light": "#78377c",
    "dark": "#ca84ce",
    "hatch": "dotted",
    "glyph": "◆",
    "glyphName": "diamond",
    "oklchLight": "oklch(45.04% 0.1297 325.2)",
    "oklchDark": "oklch(71.02% 0.1297 324.9)"
  },
  {
    "id": "k4",
    "index": 4,
    "light": "#5f646a",
    "dark": "#b4bac1",
    "hatch": "horizontal",
    "glyph": "○",
    "glyphName": "ring",
    "oklchLight": "oklch(50.09% 0.0114 252.9)",
    "oklchDark": "oklch(78.63% 0.0120 252.1)"
  }
]);

export const DEPTH_MODES = Object.freeze({
  "flat": {
    "seam": "1px",
    "lift": 0,
    "hi": 0
  },
  "standard": {
    "seam": "2px",
    "lift": 1,
    "hi": 1
  },
  "machined": {
    "seam": "3px",
    "lift": 1.8,
    "hi": 1.15
  }
});

export const MOTION_TOKENS = Object.freeze({
  "ease": {
    "instrument": "cubic-bezier(0.2, 0.7, 0.2, 1)",
    "ui": "cubic-bezier(0.25, 0.1, 0.25, 1)"
  },
  "duration": {
    "press": "90ms",
    "state": "220ms",
    "reveal": "380ms",
    "lift": "820ms",
    "reduced": "0ms"
  }
});
