// Captured by the live Pact verification in this repository.
export const sampleReport = {
  "schema": 2,
  "issueKey": "VERIFY-1",
  "scope": "both",
  "environment": {
    "id": "9635a43c-1c71-47a4-b501-7af51021c3b6",
    "name": "rollback-planner-integration"
  },
  "capturedAt": "2026-12-21T21:43:22.587Z",
  "source": {
    "kind": "pact-broker",
    "origin": "https://127.0.0.1:19443",
    "runId": "50906052233-1",
    "url": "https://github.com/captainbishop/rollback-planner/actions/runs/50906052233",
    "archive": "pact-records-v1"
  },
  "deployments": [
    {
      "service": "consumer",
      "role": "current",
      "name": "Release Review",
      "version": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
      "id": "62eb654e-8f3c-447a-b9f0-d33a5c4fa799",
      "url": "https://127.0.0.1:19443/deployed-versions/62eb654e-8f3c-447a-b9f0-d33a5c4fa799",
      "instance": ""
    },
    {
      "service": "provider",
      "role": "current",
      "name": "Open Policy Agent",
      "version": "sha256:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87",
      "id": "6ca00c8c-c08d-45c8-a343-ee80f3c0bb49",
      "url": "https://127.0.0.1:19443/deployed-versions/6ca00c8c-c08d-45c8-a343-ee80f3c0bb49",
      "instance": ""
    },
    {
      "service": "consumer",
      "role": "target",
      "name": "Release Review",
      "version": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
      "id": "b3c2fc22-f243-4bcb-b331-6012a9401554",
      "url": "https://127.0.0.1:19443/deployed-versions/b3c2fc22-f243-4bcb-b331-6012a9401554"
    },
    {
      "service": "provider",
      "role": "target",
      "name": "Open Policy Agent",
      "version": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
      "id": "15bd3f89-109d-4a71-96ba-7feafc6df808",
      "url": "https://127.0.0.1:19443/deployed-versions/15bd3f89-109d-4a71-96ba-7feafc6df808"
    }
  ],
  "checks": [
    {
      "consumer": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
      "provider": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
      "result": "fail",
      "url": "https://127.0.0.1:19443/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/0a26a539c141c9918df44cc19d1f0466cd46edc3/metadata/Y3ZuPXNoYTI1NiUzQTJjNGJjNDQ0MDQ0NGZhZWY5YjM3ZjVjMmIzNTFlYzNjMWY1YjM5ZTYyNDhiMzJiMGI4MTJmY2M1NWQxODg3N2U/verification-results/102",
      "verifiedAt": "2026-12-21T21:43:19+00:00",
      "statusMismatch": "expected 200 but was 400"
    },
    {
      "consumer": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
      "provider": "sha256:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87",
      "result": "pass",
      "url": "https://127.0.0.1:19443/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/metadata/Y3ZuPXNoYTI1NiUzQTUyMjY5ZDQ3YmI1OTYzNGJiZjc0MDg2YTQ2YTlhM2Q2M2JhMWY0YzUyMmMyNmI3NThkY2M0MWI4Y2FiZmMxZDE/verification-results/103",
      "verifiedAt": "2026-12-21T21:43:21+00:00"
    },
    {
      "consumer": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
      "provider": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
      "result": "pass",
      "url": "https://127.0.0.1:19443/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/metadata/Y3ZuPXNoYTI1NiUzQTUyMjY5ZDQ3YmI1OTYzNGJiZjc0MDg2YTQ2YTlhM2Q2M2JhMWY0YzUyMmMyNmI3NThkY2M0MWI4Y2FiZmMxZDE/verification-results/101",
      "verifiedAt": "2026-12-21T21:43:19+00:00"
    }
  ],
  "records": {
    "https://127.0.0.1:19443/deployed-versions/62eb654e-8f3c-447a-b9f0-d33a5c4fa799": {
      "uuid": "62eb654e-8f3c-447a-b9f0-d33a5c4fa799",
      "currentlyDeployed": true,
      "createdAt": "2026-12-21T21:43:22+00:00",
      "_embedded": {
        "pacticipant": {
          "name": "Release Review",
          "_links": {
            "self": {
              "href": "http://127.0.0.1:19294/pacticipants/Release%20Review"
            }
          }
        },
        "version": {
          "number": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
          "_links": {
            "self": {
              "title": "Version",
              "name": "sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e",
              "href": "http://127.0.0.1:19294/pacticipants/Release%20Review/versions/sha256%3A2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e"
            }
          }
        },
        "environment": {
          "uuid": "9635a43c-1c71-47a4-b501-7af51021c3b6",
          "name": "rollback-planner-integration",
          "displayName": "Rollback Planner Integration",
          "production": false,
          "createdAt": "2026-12-21T21:43:19+00:00",
          "_links": {
            "self": {
              "title": "Environment",
              "name": "rollback-planner-integration",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6"
            },
            "pb:currently-deployed-deployed-versions": {
              "title": "Versions currently deployed to Rollback Planner Integration environment",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6/deployed-versions/currently-deployed"
            },
            "pb:currently-supported-released-versions": {
              "title": "Versions released and supported in Rollback Planner Integration environment",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6/released-versions/currently-supported"
            },
            "pb:environments": {
              "title": "Environments",
              "href": "http://127.0.0.1:19294/environments"
            }
          }
        }
      },
      "_links": {
        "self": {
          "href": "http://127.0.0.1:19294/deployed-versions/62eb654e-8f3c-447a-b9f0-d33a5c4fa799"
        }
      }
    },
    "https://127.0.0.1:19443/deployed-versions/6ca00c8c-c08d-45c8-a343-ee80f3c0bb49": {
      "uuid": "6ca00c8c-c08d-45c8-a343-ee80f3c0bb49",
      "currentlyDeployed": true,
      "createdAt": "2026-12-21T21:43:22+00:00",
      "_embedded": {
        "pacticipant": {
          "name": "Open Policy Agent",
          "_links": {
            "self": {
              "href": "http://127.0.0.1:19294/pacticipants/Open%20Policy%20Agent"
            }
          }
        },
        "version": {
          "number": "sha256:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87",
          "_links": {
            "self": {
              "title": "Version",
              "name": "sha256:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87",
              "href": "http://127.0.0.1:19294/pacticipants/Open%20Policy%20Agent/versions/sha256%3A6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87"
            }
          }
        },
        "environment": {
          "uuid": "9635a43c-1c71-47a4-b501-7af51021c3b6",
          "name": "rollback-planner-integration",
          "displayName": "Rollback Planner Integration",
          "production": false,
          "createdAt": "2026-12-21T21:43:19+00:00",
          "_links": {
            "self": {
              "title": "Environment",
              "name": "rollback-planner-integration",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6"
            },
            "pb:currently-deployed-deployed-versions": {
              "title": "Versions currently deployed to Rollback Planner Integration environment",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6/deployed-versions/currently-deployed"
            },
            "pb:currently-supported-released-versions": {
              "title": "Versions released and supported in Rollback Planner Integration environment",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6/released-versions/currently-supported"
            },
            "pb:environments": {
              "title": "Environments",
              "href": "http://127.0.0.1:19294/environments"
            }
          }
        }
      },
      "_links": {
        "self": {
          "href": "http://127.0.0.1:19294/deployed-versions/6ca00c8c-c08d-45c8-a343-ee80f3c0bb49"
        }
      }
    },
    "https://127.0.0.1:19443/deployed-versions/b3c2fc22-f243-4bcb-b331-6012a9401554": {
      "uuid": "b3c2fc22-f243-4bcb-b331-6012a9401554",
      "currentlyDeployed": false,
      "undeployedAt": "2026-12-21T21:43:22+00:00",
      "createdAt": "2026-12-21T21:43:20+00:00",
      "_embedded": {
        "pacticipant": {
          "name": "Release Review",
          "_links": {
            "self": {
              "href": "http://127.0.0.1:19294/pacticipants/Release%20Review"
            }
          }
        },
        "version": {
          "number": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
          "_links": {
            "self": {
              "title": "Version",
              "name": "sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1",
              "href": "http://127.0.0.1:19294/pacticipants/Release%20Review/versions/sha256%3A52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1"
            }
          }
        },
        "environment": {
          "uuid": "9635a43c-1c71-47a4-b501-7af51021c3b6",
          "name": "rollback-planner-integration",
          "displayName": "Rollback Planner Integration",
          "production": false,
          "createdAt": "2026-12-21T21:43:19+00:00",
          "_links": {
            "self": {
              "title": "Environment",
              "name": "rollback-planner-integration",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6"
            },
            "pb:currently-deployed-deployed-versions": {
              "title": "Versions currently deployed to Rollback Planner Integration environment",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6/deployed-versions/currently-deployed"
            },
            "pb:currently-supported-released-versions": {
              "title": "Versions released and supported in Rollback Planner Integration environment",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6/released-versions/currently-supported"
            },
            "pb:environments": {
              "title": "Environments",
              "href": "http://127.0.0.1:19294/environments"
            }
          }
        }
      },
      "_links": {
        "self": {
          "href": "http://127.0.0.1:19294/deployed-versions/b3c2fc22-f243-4bcb-b331-6012a9401554"
        }
      }
    },
    "https://127.0.0.1:19443/deployed-versions/15bd3f89-109d-4a71-96ba-7feafc6df808": {
      "uuid": "15bd3f89-109d-4a71-96ba-7feafc6df808",
      "currentlyDeployed": false,
      "undeployedAt": "2026-12-21T21:43:22+00:00",
      "createdAt": "2026-12-21T21:43:20+00:00",
      "_embedded": {
        "pacticipant": {
          "name": "Open Policy Agent",
          "_links": {
            "self": {
              "href": "http://127.0.0.1:19294/pacticipants/Open%20Policy%20Agent"
            }
          }
        },
        "version": {
          "number": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
          "_links": {
            "self": {
              "title": "Version",
              "name": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
              "href": "http://127.0.0.1:19294/pacticipants/Open%20Policy%20Agent/versions/sha256%3Afadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8"
            }
          }
        },
        "environment": {
          "uuid": "9635a43c-1c71-47a4-b501-7af51021c3b6",
          "name": "rollback-planner-integration",
          "displayName": "Rollback Planner Integration",
          "production": false,
          "createdAt": "2026-12-21T21:43:19+00:00",
          "_links": {
            "self": {
              "title": "Environment",
              "name": "rollback-planner-integration",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6"
            },
            "pb:currently-deployed-deployed-versions": {
              "title": "Versions currently deployed to Rollback Planner Integration environment",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6/deployed-versions/currently-deployed"
            },
            "pb:currently-supported-released-versions": {
              "title": "Versions released and supported in Rollback Planner Integration environment",
              "href": "http://127.0.0.1:19294/environments/9635a43c-1c71-47a4-b501-7af51021c3b6/released-versions/currently-supported"
            },
            "pb:environments": {
              "title": "Environments",
              "href": "http://127.0.0.1:19294/environments"
            }
          }
        }
      },
      "_links": {
        "self": {
          "href": "http://127.0.0.1:19294/deployed-versions/15bd3f89-109d-4a71-96ba-7feafc6df808"
        }
      }
    },
    "https://127.0.0.1:19443/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/0a26a539c141c9918df44cc19d1f0466cd46edc3/metadata/Y3ZuPXNoYTI1NiUzQTJjNGJjNDQ0MDQ0NGZhZWY5YjM3ZjVjMmIzNTFlYzNjMWY1YjM5ZTYyNDhiMzJiMGI4MTJmY2M1NWQxODg3N2U/verification-results/102": {
      "providerName": "Open Policy Agent",
      "providerApplicationVersion": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
      "success": false,
      "verificationDate": "2026-12-21T21:43:19+00:00",
      "testResults": [
        {
          "interactionDescription": "Install the review release review policy",
          "interactionId": "9b477bfd3c203aa2e0286b52a4018bc159771c55",
          "mismatches": [
            {
              "attribute": "status",
              "description": "expected 200 but was 400"
            }
          ],
          "success": false
        }
      ],
      "verifiedBy": {
        "implementation": "Pact-Rust",
        "version": "1.6.0",
        "client_implementation": "pact_verifier_cli",
        "client_test_framework": "pact_verifier_cli",
        "client_version": "1.5.1"
      },
      "_links": {
        "self": {
          "title": "Verification result",
          "name": "Verification result 102 for Pact between Release Review (sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e) and Open Policy Agent",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/0a26a539c141c9918df44cc19d1f0466cd46edc3/verification-results/102"
        },
        "pb:pact-version": {
          "title": "Pact",
          "name": "Pact between Release Review (sha256:2c4bc4440444faef9b37f5c2b351ec3c1f5b39e6248b32b0b812fcc55d18877e) and Open Policy Agent",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/0a26a539c141c9918df44cc19d1f0466cd46edc3/metadata/Y3ZuPXNoYTI1NiUzQTJjNGJjNDQ0MDQ0NGZhZWY5YjM3ZjVjMmIzNTFlYzNjMWY1YjM5ZTYyNDhiMzJiMGI4MTJmY2M1NWQxODg3N2U"
        },
        "pb:triggered-webhooks": {
          "title": "Webhooks triggered by the publication of this verification result",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/0a26a539c141c9918df44cc19d1f0466cd46edc3/verification-results/102/triggered-webhooks"
        }
      }
    },
    "https://127.0.0.1:19443/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/metadata/Y3ZuPXNoYTI1NiUzQTUyMjY5ZDQ3YmI1OTYzNGJiZjc0MDg2YTQ2YTlhM2Q2M2JhMWY0YzUyMmMyNmI3NThkY2M0MWI4Y2FiZmMxZDE/verification-results/103": {
      "providerName": "Open Policy Agent",
      "providerApplicationVersion": "sha256:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87",
      "success": true,
      "verificationDate": "2026-12-21T21:43:21+00:00",
      "testResults": [
        {
          "interactionId": "f560e25b64e0be974b319361327043f518385fd7",
          "success": true
        }
      ],
      "verifiedBy": {
        "implementation": "Pact-Rust",
        "version": "1.6.0",
        "client_implementation": "pact_verifier_cli",
        "client_test_framework": "pact_verifier_cli",
        "client_version": "1.5.1"
      },
      "_links": {
        "self": {
          "title": "Verification result",
          "name": "Verification result 103 for Pact between Release Review (sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1) and Open Policy Agent",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/verification-results/103"
        },
        "pb:pact-version": {
          "title": "Pact",
          "name": "Pact between Release Review (sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1) and Open Policy Agent",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/metadata/Y3ZuPXNoYTI1NiUzQTUyMjY5ZDQ3YmI1OTYzNGJiZjc0MDg2YTQ2YTlhM2Q2M2JhMWY0YzUyMmMyNmI3NThkY2M0MWI4Y2FiZmMxZDE"
        },
        "pb:triggered-webhooks": {
          "title": "Webhooks triggered by the publication of this verification result",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/verification-results/103/triggered-webhooks"
        }
      }
    },
    "https://127.0.0.1:19443/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/metadata/Y3ZuPXNoYTI1NiUzQTUyMjY5ZDQ3YmI1OTYzNGJiZjc0MDg2YTQ2YTlhM2Q2M2JhMWY0YzUyMmMyNmI3NThkY2M0MWI4Y2FiZmMxZDE/verification-results/101": {
      "providerName": "Open Policy Agent",
      "providerApplicationVersion": "sha256:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8",
      "success": true,
      "verificationDate": "2026-12-21T21:43:19+00:00",
      "testResults": [
        {
          "interactionId": "f560e25b64e0be974b319361327043f518385fd7",
          "success": true
        }
      ],
      "verifiedBy": {
        "implementation": "Pact-Rust",
        "version": "1.6.0",
        "client_implementation": "pact_verifier_cli",
        "client_test_framework": "pact_verifier_cli",
        "client_version": "1.5.1"
      },
      "_links": {
        "self": {
          "title": "Verification result",
          "name": "Verification result 101 for Pact between Release Review (sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1) and Open Policy Agent",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/verification-results/101"
        },
        "pb:pact-version": {
          "title": "Pact",
          "name": "Pact between Release Review (sha256:52269d47bb59634bbf74086a46a9a3d63ba1f4c522c26b758dcc41b8cabfc1d1) and Open Policy Agent",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/metadata/Y3ZuPXNoYTI1NiUzQTUyMjY5ZDQ3YmI1OTYzNGJiZjc0MDg2YTQ2YTlhM2Q2M2JhMWY0YzUyMmMyNmI3NThkY2M0MWI4Y2FiZmMxZDE"
        },
        "pb:triggered-webhooks": {
          "title": "Webhooks triggered by the publication of this verification result",
          "href": "http://127.0.0.1:19294/pacts/provider/Open%20Policy%20Agent/consumer/Release%20Review/pact-version/56585ca7acf1ca43c00381be704a30d0b65005bd/verification-results/101/triggered-webhooks"
        }
      }
    }
  }
};
