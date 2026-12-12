// ROS support: rosbag and rosbridge telemetry and the RosDriver. A separate entry point
// (`@gov.nasa.jpl.honeycomb/extensions/ros`) because it brings in roslib, which opens
// WebSockets, and the rosbag readers; apps that do not use ROS never bundle them.
import { Loaders } from '@gov.nasa.jpl.honeycomb/core';
import { loadRos } from './telemetry/loadRos.js';

export { loadRos, loadRosbag, loadRosWebsocket } from './telemetry/loadRos.js';
export { RosDriver } from './drivers/RosDriver.js';

/** Registers the `ros`/`rosbag` telemetry loaders and the `RosDriver` driver. */
export function registerRosLoaders() {
    Loaders.registerTelemetryAnimatorLoader(['ros', 'rosbag'], loadRos);

    Loaders.registerDriver('RosDriver', async (options) => {
        const { RosDriver } = await import('./drivers/RosDriver.js');
        return new RosDriver(options);
    });
}
