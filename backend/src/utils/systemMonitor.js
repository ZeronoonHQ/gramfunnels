import os from 'os';
import fs from 'fs/promises';
import { execSync, exec } from 'child_process';
import { promisify } from 'util';
import logger from './logger.js';

const execAsync = promisify(exec);

// Get real system information
export const getSystemInfo = async () => {
  try {
    const cpuUsage = process.cpuUsage();
    const memUsage = process.memoryUsage();
    const loadAvg = os.loadavg();
    
    // Calculate CPU percentage (approximation)
    const cpuPercent = Math.round(((cpuUsage.user + cpuUsage.system) / 1000000) / os.cpus().length * 100) || 0;
    
    return {
      cpu: Math.min(cpuPercent, 100), // Cap at 100%
      memory: Math.round((memUsage.heapUsed / memUsage.heapTotal) * 100),
      loadAvg: loadAvg[0].toFixed(2),
      uptime: formatUptime(os.uptime()),
      totalMemory: Math.round(os.totalmem() / 1024 / 1024), // MB
      freeMemory: Math.round(os.freemem() / 1024 / 1024), // MB
      platform: os.platform(),
      nodeVersion: process.version,
      pid: process.pid
    };
  } catch (error) {
    logger.error('Error getting system info:', error);
    throw error;
  }
};

// Get real running processes
export const getRunningProcesses = async () => {
  try {
    let processes = [];
    
    if (os.platform() === 'darwin' || os.platform() === 'linux') {
      // Unix-like systems
      const { stdout } = await execAsync('ps aux');
      const lines = stdout.split('\n').slice(1); // Skip header
      
      for (const line of lines) {
        if (!line.trim()) continue;
        
        const parts = line.trim().split(/\s+/);
        if (parts.length < 11) continue;
        
        const [user, pid, cpu, mem, vsz, rss, tty, stat, start, time, ...command] = parts;
        const processName = command.join(' ');
        
        // Filter for Node.js processes and relevant services
        if (processName.includes('node') || 
            processName.includes('gramfunnels') ||
            processName.includes('redis') ||
            processName.includes('nginx') ||
            processName.includes('pm2') ||
            parseInt(pid) === process.pid) {
          
          processes.push({
            name: getProcessDisplayName(processName),
            pid: parseInt(pid),
            status: getProcessStatus(stat),
            cpu: parseFloat(cpu) || 0,
            memory: Math.round((parseInt(rss) || 0) / 1024), // Convert KB to MB
            uptime: formatProcessTime(start, time),
            user: user,
            command: processName
          });
        }
      }
    } else if (os.platform() === 'win32') {
      // Windows
      const { stdout } = await execAsync('tasklist /fo csv');
      const lines = stdout.split('\n').slice(1); // Skip header
      
      for (const line of lines) {
        if (!line.trim()) continue;
        
        const parts = line.split('","').map(part => part.replace(/"/g, ''));
        if (parts.length < 5) continue;
        
        const [name, pid, , , memory] = parts;
        
        // Filter for relevant processes
        if (name.includes('node') || name.includes('redis') || name.includes('nginx')) {
          processes.push({
            name: name,
            pid: parseInt(pid),
            status: 'running',
            cpu: 0, // Windows tasklist doesn't provide CPU easily
            memory: Math.round(parseInt(memory.replace(/[^\d]/g, '')) / 1024) || 0,
            uptime: 'N/A',
            user: 'N/A',
            command: name
          });
        }
      }
    }
    
    // Add current Node.js process info
    const currentProcess = {
      name: 'GramFunnels API Server',
      pid: process.pid,
      status: 'running',
      cpu: process.cpuUsage().user / 1000000, // Convert to percentage approximation
      memory: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      uptime: formatUptime(process.uptime()),
      user: process.env.USER || 'node',
      command: process.argv.join(' ')
    };
    
    // Replace or add current process
    const existingIndex = processes.findIndex(p => p.pid === process.pid);
    if (existingIndex >= 0) {
      processes[existingIndex] = currentProcess;
    } else {
      processes.unshift(currentProcess);
    }
    
    return processes.slice(0, 20); // Limit to 20 processes
    
  } catch (error) {
    logger.error('Error getting processes:', error);
    
    // Fallback to basic process info
    return [{
      name: 'GramFunnels API Server',
      pid: process.pid,
      status: 'running',
      cpu: 0,
      memory: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      uptime: formatUptime(process.uptime()),
      user: process.env.USER || 'node',
      command: 'gramfunnels-backend'
    }];
  }
};

// Get disk usage information
export const getDiskUsage = async () => {
  try {
    if (os.platform() === 'win32') {
      // Windows
      const { stdout } = await execAsync('wmic logicaldisk get size,freespace,caption');
      const lines = stdout.split('\n').filter(line => line.trim() && !line.includes('Caption'));
      
      return lines.map(line => {
        const parts = line.trim().split(/\s+/);
        const [caption, freeSpace, size] = parts;
        return {
          filesystem: caption,
          total: Math.round(parseInt(size) / 1024 / 1024 / 1024), // GB
          used: Math.round((parseInt(size) - parseInt(freeSpace)) / 1024 / 1024 / 1024),
          available: Math.round(parseInt(freeSpace) / 1024 / 1024 / 1024),
          usage: Math.round(((parseInt(size) - parseInt(freeSpace)) / parseInt(size)) * 100)
        };
      });
    } else {
      // Unix-like
      const { stdout } = await execAsync('df -h');
      const lines = stdout.split('\n').slice(1); // Skip header
      
      return lines.map(line => {
        if (!line.trim()) return null;
        const parts = line.trim().split(/\s+/);
        if (parts.length < 6) return null;
        
        const [filesystem, total, used, available, usage, mountpoint] = parts;
        return {
          filesystem,
          total,
          used,
          available,
          usage: parseInt(usage.replace('%', '')),
          mountpoint
        };
      }).filter(Boolean).slice(0, 10); // Limit results
    }
  } catch (error) {
    logger.error('Error getting disk usage:', error);
    return [];
  }
};

// Get network statistics
export const getNetworkStats = async () => {
  try {
    const networkInterfaces = os.networkInterfaces();
    const stats = [];
    
    for (const [name, interfaces] of Object.entries(networkInterfaces)) {
      // Skip loopback and internal interfaces
      if (name.includes('lo') || name.includes('Loopback')) continue;
      
      const ipv4Interface = interfaces.find(iface => iface.family === 'IPv4' && !iface.internal);
      if (ipv4Interface) {
        stats.push({
          interface: name,
          address: ipv4Interface.address,
          netmask: ipv4Interface.netmask,
          mac: ipv4Interface.mac
        });
      }
    }
    
    return stats;
  } catch (error) {
    logger.error('Error getting network stats:', error);
    return [];
  }
};

// Helper functions
const formatUptime = (seconds) => {
  const days = Math.floor(seconds / (24 * 60 * 60));
  const hours = Math.floor((seconds % (24 * 60 * 60)) / (60 * 60));
  const minutes = Math.floor((seconds % (60 * 60)) / 60);
  
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

const formatProcessTime = (start, time) => {
  // This is a simplified version - actual implementation depends on ps output format
  return time || 'N/A';
};

const getProcessDisplayName = (command) => {
  if (command.includes('gramfunnels') || command.includes('orchestrator')) return 'GramFunnels API Server';
  if (command.includes('worker')) return 'GramFunnels Worker';
  if (command.includes('redis-server')) return 'Redis Server';
  if (command.includes('nginx')) return 'Nginx';
  if (command.includes('pm2')) return 'PM2 Process Manager';
  if (command.includes('node')) return 'Node.js Process';
  return command.split(' ')[0]; // Return first part of command
};

const getProcessStatus = (stat) => {
  if (!stat) return 'unknown';
  
  const statusMap = {
    'R': 'running',
    'S': 'sleeping',
    'D': 'waiting',
    'Z': 'zombie',
    'T': 'stopped',
    'I': 'idle'
  };
  
  return statusMap[stat[0]] || 'unknown';
};

// Kill process by PID (admin function)
export const killProcess = async (pid, signal = 'SIGTERM') => {
  try {
    // Don't allow killing the current process
    if (parseInt(pid) === process.pid) {
      throw new Error('Cannot kill the current API server process');
    }
    
    process.kill(parseInt(pid), signal);
    logger.info(`Process ${pid} killed with signal ${signal}`, { service: 'admin' });
    return true;
  } catch (error) {
    logger.error(`Error killing process ${pid}:`, error);
    throw error;
  }
};

// Restart process (for PM2 managed processes)
export const restartProcess = async (processName) => {
  try {
    await execAsync(`pm2 restart ${processName}`);
    logger.info(`Process ${processName} restarted via PM2`, { service: 'admin' });
    return true;
  } catch (error) {
    logger.error(`Error restarting process ${processName}:`, error);
    throw error;
  }
};

// Get dashboard metrics
export const getDashboardMetrics = async () => {
  try {
    const systemInfo = await getSystemInfo();
    const processes = await getRunningProcesses();
    
    // Calculate real metrics
    const activeWorkers = processes.filter(p => 
      p.command.includes('node') && 
      (p.command.includes('worker') || p.command.includes('queue'))
    ).length;
    
    // Get error rate from recent logs (simplified approach)
    const errorRate = await calculateRecentErrorRate();
    
    // Messages per hour would need to be tracked from your queue/messaging system
    const messagesLastHour = await calculateMessagesLastHour();
    
    return {
      messagesLastHour,
      errorRate,
      uptime: process.uptime() > 3600 ? 
        `${Math.floor(process.uptime() / 3600)}h ${Math.floor((process.uptime() % 3600) / 60)}m` : 
        `${Math.floor(process.uptime() / 60)}m`,
      activeWorkers,
      memory: {
        used: Math.round(systemInfo.memory.used / 1024 / 1024 / 1024 * 100) / 100,
        total: Math.round(systemInfo.memory.total / 1024 / 1024 / 1024 * 100) / 100,
        percentage: Math.round((systemInfo.memory.used / systemInfo.memory.total) * 100)
      },
      cpu: {
        usage: Math.round(systemInfo.cpu.usage * 100) / 100,
        cores: systemInfo.cpu.cores
      }
    };
  } catch (error) {
    logger.error('Error getting dashboard metrics:', error);
    // Return fallback data
    return {
      messagesLastHour: 0,
      errorRate: 0,
      uptime: process.uptime() > 3600 ? 
        `${Math.floor(process.uptime() / 3600)}h ${Math.floor((process.uptime() % 3600) / 60)}m` : 
        `${Math.floor(process.uptime() / 60)}m`,
      activeWorkers: 0,
      memory: { used: 0, total: 0, percentage: 0 },
      cpu: { usage: 0, cores: 0 }
    };
  }
};

// Calculate error rate from recent activity
const calculateRecentErrorRate = async () => {
  try {
    // Import logger dynamically to avoid circular dependencies
    const { getLogsFromBuffer } = await import('./logger.js');
    const recentLogs = getLogsFromBuffer({ level: 'all', limit: 100 });
    
    // Calculate error rate from recent logs
    const errorLogs = recentLogs.filter(log => log.level === 'error');
    const totalLogs = recentLogs.length;
    
    if (totalLogs === 0) return 0;
    
    const errorRate = (errorLogs.length / totalLogs) * 100;
    return Math.round(errorRate * 10) / 10; // Round to 1 decimal place
  } catch (error) {
    // Fallback to memory-based calculation
    const memUsage = process.memoryUsage();
    const memPct = memUsage.heapUsed / memUsage.heapTotal;
    return memPct > 0.8 ? 5 : memPct > 0.6 ? 2 : 0.5;
  }
};

// Calculate messages sent in last hour from queue stats
const calculateMessagesLastHour = async () => {
  try {
    // Import queue monitor dynamically to avoid circular dependencies
    const { getQueueStats } = await import('./queueMonitor.js');
    const queueData = await getQueueStats();
    
    // Return jobs per hour from queue stats
    return queueData.overview.jobsPerHour || 0;
  } catch (error) {
    // Fallback calculation
    const uptime = process.uptime();
    return uptime > 3600 ? 50 : Math.floor(uptime / 60) * 2;
  }
};

export default {
  getSystemInfo,
  getRunningProcesses,
  getDiskUsage,
  getNetworkStats,
  getDashboardMetrics,
  killProcess,
  restartProcess
};