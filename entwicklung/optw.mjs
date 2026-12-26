import {workerData,parentPort} from "worker_threads";import {optimiere} from "./opt.mjs";import {POSE} from "./posen.mjs";for(const n of workerData)parentPort.postMessage([n,optimiere(POSE[n])]);
