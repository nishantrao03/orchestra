
import net from "node:net";
import { createFallbackLookup } from "./dns-lookup.js";

const fallbackLookup = createFallbackLookup();

/**
 * Custom stream factory for node-postgres.
 *
 * pg supplies its connection configuration to this function.
 * The original hostname is retained; only DNS resolution is customized.
 */
export function createPgStream(config) {
    const socket = new net.Socket();

    const originalConnect = socket.connect.bind(socket);

    socket.connect = (port, host) => {
        return originalConnect({
            port,
            host,
            lookup: fallbackLookup
        });
    };

    return socket;
}
