import { valetudoAPI } from "@api/client";

// The shared API layer uses "./api/v2", which would resolve to /next/api/v2 when served under /next/
valetudoAPI.defaults.baseURL = "../api/v2";
