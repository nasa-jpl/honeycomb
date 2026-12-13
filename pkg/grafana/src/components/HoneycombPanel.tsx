import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { css, cx } from '@emotion/css';
import _ from 'lodash';

import { DataHoverEvent, type PanelProps } from '@grafana/data';
import { usePanelContext } from '@grafana/ui';

import {
    VideoPlayer,
    useHoneycomb,
    EventWatcher,
    TimelineDataVolumeFrame,
    TimelineProps,
    Timeline,
    SceneLoader
} from '@gov.nasa.jpl.honeycomb/ui';

import { SceneObject } from '@gov.nasa.jpl.honeycomb/core';

import { WorldOptions, type HoneycombPanelOptions } from '../types.js';
import { applyOptionsToViewer, getValueAndTimeFields } from '../honeycomb/utils.js';


import { App, GrafanaHoneycombViewer } from './App.js';
import { HoneycombConfigContext, type HoneycombConfig } from '../config.js';
import { VideoSpeedPicker } from './VideoSpeedPicker.js';
import { GridColorListener } from './GridColor.js';
import { LayerTags } from './LayerTags.js';
import { AnnotationWidgets } from './AnnotationWidgets.js';
import { LightDirection } from './LightDirection.js';
import { useGrafanaHoneycomb } from './Context.js';
import { LoadWrapper } from './LoadWrapper.js';
import { VideoPlayerBar } from './VideoPlayerBar.js';
import { ViewerErrors } from './ViewerErrors.js';

export interface TimeRange2 {
    from: number;
    to: number;
}

interface HoneycombInnerProps extends Props {
    containerRef: Element;
}

const ANIMATOR_EVENTS = ['change'];
const HoneycombInner: React.FC<HoneycombInnerProps> = ({
    options,
    height,
    data,
    timeRange,
    containerRef,
    onOptionsChange
}) => {
    const { viewer } = useHoneycomb<GrafanaHoneycombViewer>();
    const { drivers, animators } = useGrafanaHoneycomb();
    const panelContext = usePanelContext();

    useEffect(() => {
        applyOptionsToViewer(options.worldOptions, viewer);
        viewer.updateAllDrivers(true);
        viewer.dirty = true;
    }, [viewer, options.worldOptions]);

    useEffect(() => {
        animators.kinematics.options(options);
        animators.annotations.options(options);
        viewer.updateAllDrivers(true);
    }, [options, animators, viewer]);

    useEffect(() => {
        animators.kinematics.data(data.series);
        animators.annotations.data(data.series);
        drivers.frameTrajectories.reload();
    }, [animators, data, drivers.frameTrajectories, viewer]);

    useEffect(() => {
        drivers.frameTrajectories.set(options.frameTrajectoriesOptions);
        drivers.frameTrajectories.setScene(options.scene);
        drivers.frameTrajectories.reload();
        viewer.dirty = true;
    }, [viewer, options.frameTrajectoriesOptions, options.scene, drivers]);

    useEffect(() => {
        for (const animator of Object.values(animators)) {
            animator.updateTimeRange(timeRange);
        }

        // Live data
        if (timeRange.raw.to === 'now') {
            if (viewer.isLive) {
                viewer.animator.setTime(viewer.animator.endTime);
            }
        } else if (
            viewer.animator.time < viewer.animator.startTime ||
            viewer.animator.time > viewer.animator.endTime
        ) {
            // Clamp the time to the Grafana min/max
            viewer.animator.setTime(Math.min(Math.max(
                viewer.animator.time, viewer.animator.startTime), viewer.animator.endTime
            ));
        }
    }, [animators, timeRange, viewer.animator, viewer.isLive]);

    const onPlaybackSpeedChange = useCallback((playbackSpeed: number) => {
        onOptionsChange({
            ...options,
            worldOptions: {
                ...options.worldOptions,
                playbackSpeed
            }
        });
    }, [options, onOptionsChange]);

    const onWorldOptionsChange = useCallback((diff: Partial<WorldOptions>) => {
        onOptionsChange({
            ...options,
            worldOptions: {
                ...options.worldOptions,
                ...diff
            }
        });
    }, [options, onOptionsChange]);

    const onSceneChange = useCallback((scene: SceneObject[]) => {
        onOptionsChange({
            ...options,
            scene
        });
    }, [options, onOptionsChange]);

    const onAnimatorChange = useCallback(() => {
        panelContext.eventBus.publish(
            new DataHoverEvent({
                point: {
                    time: viewer.animator.time * 1000,
                },
            })
        );
    }, [panelContext, viewer]);

    const timelineProps = useMemo<TimelineProps>(() => {
        const frames: TimelineDataVolumeFrame[] = [];
        for (const volumeField of options.dataVolumes) {
            if (volumeField.field) {
                const fields = getValueAndTimeFields(data.series, volumeField.field);
                if (fields) {
                    const { value: valueField, time: timeField } = fields;
                    frames.push({
                        name: volumeField.name,
                        color: volumeField.color,
                        // Filter out empty time slices of this field
                        // This happens when you merge tables (usually this indicates a not so great query...)
                        times: timeField.values.filter((_v, i) => (
                            valueField.values[i] !== undefined && valueField.values[i] !== null
                        )),
                    });
                }
            }
        }

        return {
            start: timeRange.from.valueOf(),
            end: timeRange.to.valueOf(),
            volumes: frames
        };
    }, [data, options.dataVolumes, timeRange]);

    return (
        <>
            <EventWatcher
                target={viewer.animator}
                onEventFired={onAnimatorChange}
                events={ANIMATOR_EVENTS}
            />
            <LightDirection
                viewer={viewer}
                onWorldOptionsChange={onWorldOptionsChange}
            />
            <LoadWrapper>
                <VideoPlayer
                    viewer={viewer}
                    container={containerRef}
                    playbarRight={
                        <React.Fragment>
                            <AnnotationWidgets
                                height={height}
                                scene={options.scene}
                                widgetGroups={options.widgetGroups}
                                onChangeScene={onSceneChange}
                            />
                            <LayerTags
                                height={height}
                                scene={options.scene}
                                tagGroups={options.tagGroups}
                            />
                            <VideoSpeedPicker
                                value={options.worldOptions.playbackSpeed}
                                onChange={onPlaybackSpeedChange}
                            />
                            <ViewerErrors height={height} />
                        </React.Fragment>
                    }
                    playbarBottom={<Timeline {...timelineProps} />}
                    PlayerBar={VideoPlayerBar}
                />
            </LoadWrapper>
        </>
    );
};

export type Props = PanelProps<HoneycombPanelOptions>;

/**
 * The panel's props. `T` may extend HoneycombPanelOptions with a plugin's own options; the
 * panel reads and writes only the Honeycomb part and keeps the rest on change.
 */
export interface HoneycombPanelProps<T extends HoneycombPanelOptions = HoneycombPanelOptions> extends PanelProps<T> {
    /** The annotation types and extension hooks; share it with `addHoneycombOptions`. */
    config: HoneycombConfig;
}

/** Honeycomb's 3D scene as a Grafana panel body: viewer, scene, playback bar and widgets. */
export function HoneycombPanel<T extends HoneycombPanelOptions = HoneycombPanelOptions>({ config, ...rest }: HoneycombPanelProps<T>) {
    // The inner components spread `options` on change, so a plugin's extra options survive.
    const props = rest as unknown as Props;
    const { width, height, options: { scene } } = props;
    const [containerRef, setContainerRef] = useState<Element | null>(null);

    return (
        <div
            ref={setContainerRef}
            className={cx(
                css`
          width: ${width}px;
          height: ${height}px;
          display: flex;
        `)}
        >
            <HoneycombConfigContext.Provider value={config}>
                <App>
                    <SceneLoader scene={scene} />
                    <GridColorListener />
                    {config.children}
                    {containerRef && (
                        <HoneycombInner
                            {...props}
                            containerRef={containerRef}
                        />
                    )}
                </App>
            </HoneycombConfigContext.Provider>
        </div>
    );
}
