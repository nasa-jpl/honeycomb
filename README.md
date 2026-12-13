# Honeycomb

This repo demonstrates the Honeycomb suite of packages for robotic swarm and autonomy visualization. 

There are two separate apps that showcase how to utilize Honeycomb: 
1. A Grafana panel plugin that utilizes Grafana for the telemetry playback. This is the newer approach, which has been demonstrated for CADRE and M2020.
2. A "Caspian" standalone web app that utilizes Honeycomb's built-in telemetry playback code. This is the legacy approach, which has been used in flight operations by MSL, M2020, and EELS. It's also been tested for use by SRH and CADRE.

The current recommended approach is to use the Grafana Panel Plugin.

**Try both in your browser: https://nasa-jpl.github.io/honeycomb/** (the
[Grafana panel demo](https://nasa-jpl.github.io/honeycomb/grafana/) and
[Caspian on Perseverance sol 122](https://nasa-jpl.github.io/honeycomb/caspian/#assets/configs/json/2021-06-25-20-14-48_sol00122.json);
source in [app/site](app/site/README.md)).

## Demonstrations

These YouTube videos showcase Honeycomb usage at JPL:

<a href="http://www.youtube.com/watch?feature=player_embedded&v=E3xWCqPBUFU
" target="_blank"><img src="http://img.youtube.com/vi/E3xWCqPBUFU/0.jpg" 
alt="NASA’s Self-Driving Perseverance Mars Rover Is Breaking Records" width="240" height="180" border="10" /></a>
<a href="http://www.youtube.com/watch?feature=player_embedded&v=DTNRc2N1vbg
" target="_blank"><img src="http://img.youtube.com/vi/DTNRc2N1vbg/0.jpg" 
alt="Perseverance AutoNav Avoids a Boulder" width="240" height="180" border="10" /></a>
<a href="http://www.youtube.com/watch?feature=player_embedded&v=zHXtZIYHRo8
" target="_blank"><img src="http://img.youtube.com/vi/zHXtZIYHRo8/0.jpg" 
alt="Computer Simulation of Mars Perseverance Rover's First Autonav Drive" width="240" height="180" border="10" /></a>

See also https://www-robotics.jpl.nasa.gov/what-we-do/applications/user-interfaces/

## Grafana Panel Plugin for Honeycomb panes

![Screenshot](docs/screenshot.png)

### Quick Setup
Requires Node 22 and Yarn 1 (`corepack enable`).

Build the packages, then run the Grafana plugin:
```sh
$ yarn install
$ yarn build
$ cd app/grafana
$ yarn dev
```

In a separate terminal, run Grafana and InfluxDB:
```sh
$ cd app/grafana
$ docker compose up --build
```

Then visit http://localhost:3001/. The demo dashboards use models and terrains from
`app/grafana/demo-assets/` (Git LFS: `git lfs pull`).

### Changing the data

1. Login to InfluxDB at http://localhost:8087/ with `admin` and `admin123`
2. Delete the `honeycomb` bucket
3. Create a new `honeycomb` bucket
4. Add new data (e.g., via csv upload, such as using `app/grafana/dev/data/drive.csv`)
5. When reloading the dashboard in the Grafana view (http://localhost:3001/), update the start and end times appropriately. Alternatively, you could manually update the dashboard JSON files (e.g., `app/grafana/provisioning/dashboards/dashboard-log.json`).

### Using Honeycomb in your own Grafana plugin

Depend on `@gov.nasa.jpl.honeycomb/grafana` and compose `HoneycombPanel` with your own
annotation types and drivers: see [pkg/grafana/README.md](pkg/grafana/README.md).

## Packages

Every package in `pkg/` is published to npm as `@gov.nasa.jpl.honeycomb/<name>`, built to
ES modules with type declarations. How releases work: [RELEASING.md](RELEASING.md).

## Caspian App

This is a self-contained web app that utilizes Honeycomb's config files and built-in telemetry loading, animating, and drivers.

![Screenshot](docs/caspian-screenshot.png)

https://github.com/user-attachments/assets/1d39fe77-f64a-4f9d-bb0d-54f1b119e524

### Quick Setup
Tested with node v20.

1. Install [Git LFS](https://docs.github.com/en/repositories/working-with-files/managing-large-files/installing-git-large-file-storage) if you do not have it already
2. Clone https://github.com/nasa-jpl/honeycomb-caspian-assets
3. Create a symlink `assets` to the cloned `honeycomb-caspian-assets` repo: `ln -s <path-to-honeycomb-caspian-assets> assets`

```sh
$ cd app/caspian
$ yarn install
$ yarn start
```

Then visit one of these examples:
- http://localhost:9000/browser/#/assets/configs/csv/test.json
- http://localhost:9000/browser/#/assets/configs/json/2021-06-25-20-14-48_sol00122.json

### UI Tips
Click into the 3D view to focus on it, then press `r` to make the view follow the robot.

### Changing the data
Adjust the data in https://github.com/nasa-jpl/honeycomb-caspian-assets as necessary.

## Credit
Original design and development of Honeycomb was done by Garrett Johnson and Amos Byon, along with contributions from Katherine Park, Rob Ray, Flynn Platt, Amanda Chung, and Ryan Kinnett. 

## Copyright and License

Copyright (c) 2025 California Institute of Technology (“Caltech”). U.S. Government sponsorship acknowledged.

All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:
- Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
- Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
- Neither the name of Caltech nor its operating division, the Jet Propulsion Laboratory, nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

See [LICENSE](./LICENSE)
