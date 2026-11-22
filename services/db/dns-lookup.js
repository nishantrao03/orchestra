
import { lookup as systemLookup, Resolver } from "node:dns/promises";

const DNS_SERVERS = [
    ["8.8.8.8", "8.8.4.4"],
    ["1.1.1.1", "1.0.0.1"]
];

async function resolveWithPublicDns(hostname, family = 4) {
    for (const servers of DNS_SERVERS) {
        const resolver = new Resolver();
        resolver.setServers(servers);

        try {
            let addresses;

            if (family === 6) {
                addresses = await resolver.resolve6(hostname);
            } else {
                addresses = await resolver.resolve4(hostname);
            }

            if (addresses.length > 0) {
                console.log(`DNS fallback succeeded using ${servers[0]}`);

                return addresses.map(address => ({
                    address,
                    family
                }));
            }
        } catch (error) {
            console.warn(
                `DNS server ${servers[0]} failed:`,
                error.code || error.message
            );
        }
    }

    throw new Error(`All public DNS resolvers failed for ${hostname}`);
}

/**
 * Resolve a hostname using system DNS first, then public DNS.
 * Used by our standalone DNS test and the pg socket lookup.
 */
export async function resolveWithFallback(hostname, family = 4) {
    try {
        const addresses = await systemLookup(hostname, {
            all: true,
            family
        });

        if (addresses.length > 0) {
            console.log("Resolved using system DNS");
            return addresses;
        }
    } catch (error) {
        console.warn("System DNS failed:", error.code || error.message);
    }

    return resolveWithPublicDns(hostname, family);
}

/**
 * Creates the callback-style lookup function expected by Node.js sockets.
 */
export function createFallbackLookup() {
    return function fallbackLookup(hostname, options, callback) {
        if (typeof options === "function") {
            callback = options;
            options = {};
        } else if (typeof options === "number") {
            options = { family: options };
        }

        options = options || {};

        const family = options.family || 4;

        resolveWithFallback(hostname, family)
            .then(addresses => {
                if (options.all) {
                    callback(null, addresses);
                    return;
                }

                const selected = addresses[0];

                if (!selected) {
                    const error = new Error(
                        `No IP addresses found for ${hostname}`
                    );
                    error.code = "ENOTFOUND";
                    callback(error);
                    return;
                }

                callback(
                    null,
                    selected.address,
                    selected.family
                );
            })
            .catch(callback);
    };
}
