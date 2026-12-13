import React from 'react';
import { LoadingBar } from '@grafana/ui';
import { useHoneycombApp } from '@gov.nasa.jpl.honeycomb/ui';

const loadingStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    zIndex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0)',
};

// Displays a loading bar until everything is loaded then displays the viewer
export const LoadWrapper: React.FC<React.PropsWithChildren<{}>> = (props) => {
    const { loadPercent } = useHoneycombApp();
    const { children } = props;
    const fullyLoaded = loadPercent >= 1.0;

    return (
        <React.Fragment>
            <div style={{ ...loadingStyle, display: fullyLoaded ? 'none' : 'block' }}>
                <LoadingBar width={80} />
            </div>
            <div style={{ display: fullyLoaded ? 'block' : 'none', flex: 1 }}>
                {children}
            </div>
        </React.Fragment>
    );
};
