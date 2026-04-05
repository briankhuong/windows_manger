import axios from "axios";
import { HttpsProxyAgent } from "https-proxy-agent";
import { SocksProxyAgent } from "socks-proxy-agent";
import geoip from "geoip-lite";
import { countryToLangMap, PIN_URL } from '../constants/index'
import { ProxyDB } from "../db/ProxyDB";
import WSService from "./WSService";
import { dbDao } from '../db/DbDao'
import logger from "../../logger/logger";

/**
 * Service class related to proxy functions
 * Proxy status check
 * Proxy forwarding
 */
export class ProxyService {

  constructor() {
    this.proxydb = new ProxyDB();
  }

  /**
   * Batch test
   * @param ids
   * @returns {Promise<void>}
   */
  async testBatchProxy(ids) {
    if (ids && ids.length > 0) {
      const arr = await this.proxydb.getBatchByIds(JSON.parse(ids));
      for (const item of arr) {
        await this.testProxy(item, true);
      }
    }
  }

  /**
   * Single test
   * @param proxy  Proxy info
   * @param toinfo true to get detailed IP info
   * @returns {Promise<{pings: *[], ipInfo: {}}>}
   */
  async testProxy(proxy, toinfo = false) {
    let result = { ipInfo: {}, pings: [], checkStatus: 0, updatedAt: 0 };

    // ALWAYS use the robust tunneling agents, regardless of HTTP or SOCKS5
    const agentInfo = this.getAgent(proxy);
    const agent = agentInfo.agent;

    let ipMsg;
    if (toinfo) {
      // Get IP info online
      ipMsg = await this.getIpInfo(proxy.ip);
      result.ipInfo = ipMsg;
    } else {
      // Get IP info locally
      ipMsg = await this.getGeoipIpInfo(proxy.ip);
      result.ipInfo = ipMsg;
    }
    
    let count = 0;
    for (const pin of PIN_URL) {
      const startTime = Date.now();
      try {
        const response = await axios.get(pin.url, {
          proxy: false, // Bypass Axios's broken built-in proxy handler completely
          timeout: 5000,
          httpAgent: agent, // Use our explicit tunneling agent instead
          httpsAgent: agent
        });

        const endTime = Date.now();
        const elapsedTime = endTime - startTime; // Calculate the time taken for the request
        
        if (response.status === 200) {
          count = count + 1;
          result.pings.push({
            name: pin.n,
            status: "connected",
            elapsedTime: elapsedTime
          });
        } else {
          result.pings.push({
            name: pin.n,
            status: "failed",
            reason: `Status code: ${response.status}`,
            elapsedTime: elapsedTime
          });
        }
      } catch (e) {
        logger.error(`Proxy IP network detection ip:${proxy.ip}, ping:${pin.n} failed`, e.message);
        const endTime = Date.now();
        const elapsedTime = endTime - startTime;
        result.pings.push({
          name: pin.n,
          status: "failed",
          reason: `${e.message}`,
          elapsedTime: elapsedTime
        });
      }
    }

    let checkStatus = count > 0 ? 1 : -1;
    result.checkStatus = checkStatus;
    
    // If there is an ID, update it
    if (proxy.id) {
      let data;
      if (toinfo) {
        data = {
          ...ipMsg,
          checkStatus: checkStatus,
          checkData: JSON.stringify(result.pings),
          updatedAt: dbDao.raw("strftime('%Y-%m-%d %H:%M:%S', 'now', 'localtime')")
        };
      } else {
        data = {
          checkStatus: checkStatus,
          checkData: JSON.stringify(result.pings),
          updatedAt: dbDao.raw("strftime('%Y-%m-%d %H:%M:%S', 'now', 'localtime')")
        };
      }

      await this.proxydb.update(proxy.id, data);

      WSService.broadcast({
        type: "proxyPingResult", data: {
          id: proxy.id,
          checkStatus: checkStatus,
          checkData: result.pings,
          ...ipMsg
        }
      });
    }
    return result;
  }

  /**
   * Get IP info
   * @param ip
   * @returns {Promise<void>}
   */
  async getIpInfo(ip) {
    if (ip) {
      try {
        // Call ip-api.com, specify return latitude and longitude fields
        const response = await axios.get(`http://ip-api.com/json/${ip}?fields=status,message,countryCode,country,regionName,city,timezone,lat,lon`);
        const data = response.data;
        // Check if the query is successful
        if (data.status !== "success") {
          throw new Error(data.message || "ip-api.com query failed");
        }
        const lang = this.getLanguage(data.countryCode); // Language
        // Integrate results (including latitude and longitude)
        return {
          ip: ip,
          gateway: "ip-api.com",
          countryCode: data.countryCode,
          country: data.country,
          location: `${data.country}, ${data.regionName}, ${data.city}`,
          timezone: data.timezone,
          latitude: data.lat,  // Latitude (WGS84 coordinate system)
          longitude: data.lon,  // Longitude (WGS84 coordinate system)
          countryCN: lang.name,
          language: lang.code
        };
      } catch (error) {
        try {
          logger.error(`ip-api query exception error: ${error.message}`);
          // ipapi.co (free)
          const response = await axios.get(`https://ipapi.co/${ip}/json/`);
          const data = response.data;
          if (data && data.timezone) {
            const lang = this.getLanguage(data.country); // Language
            return {
              ip: ip,
              gateway: "ipapi.co",
              countryCode: data.country,
              country: data.country_name,
              location: `${data.country_name}, ${data.region}, ${data.city}`,
              timezone: data.timezone,
              latitude: data.latitude,  // Latitude (WGS84 coordinate system)
              longitude: data.longitude,  // Longitude (WGS84 coordinate system)
              countryCN: lang.name,
              language: lang.code
            };
          }
        } catch (e) {
          logger.error(`ipapi.co query exception error: ${error.message}`);
          return await this.getGeoipIpInfo(ip);
        }
      }
    }
    return null;
  }

  async getGeoipIpInfo(ip) {
    // If it fails again, use local
    const data = geoip.lookup(ip);
    const lang = this.getLanguage(data.country); // Language
    return {
      ip: ip,
      gateway: "geoip",
      countryCode: data.country,
      country: data.country,
      location: `${data.country}, ${data.region}, ${data.city}`,
      timezone: data.timezone,
      latitude: data.ll[0],  // Latitude (WGS84 coordinate system)
      longitude: data.ll[1],  // Longitude (WGS84 coordinate system)
      countryCN: lang.name,
      language: lang.code
    };
  }

  getLanguage(country) {
    if (country) {
      const data = countryToLangMap[country.toUpperCase()];
      if (data) {
        return data;
      } else {
        logger.error(`getLanguage got undefined : ${country}`);
      }
    }
    return { code: "en-US", name: "United States" };
  }

  // NOTE: getRequestProxy is no longer used by Axios, but left intact for compatibility if used elsewhere
  getRequestProxy(proxy) {
    if (!proxy) return;
    return {
      protocol: proxy.type,
      host: proxy.ip,
      port: proxy.port,
      auth: proxy.account ? {
        username: proxy.account,
        password: proxy.password
      } : undefined
    };
  };

  // Get proxy request headers (Constructs the proper tunneling agent)
  getAgent(proxy) {
    let agent;
    let agentField = "httpsAgent";
    if (proxy) {
      switch (proxy.type.toLowerCase()) {
        case "socks5":
          agent = new SocksProxyAgent(
            proxy.account ? `socks://${proxy.account}:${proxy.password}@${proxy.ip}:${proxy.port}` : `socks://${proxy.ip}:${proxy.port}`
          );
          agentField = "httpsAgent";
          break;
        case "http":
        case "https":
          agent = new HttpsProxyAgent(
            proxy.account ? `http://${proxy.account}:${proxy.password}@${proxy.ip}:${proxy.port}` : `http://${proxy.ip}:${proxy.port}`
          );
          agentField = "httpsAgent"; // Axios relies on httpsAgent for tunneling to HTTPS targets
          break;
        default:
          break;
      }
    }
    return {
      agent,
      agentField
    };
  }
}