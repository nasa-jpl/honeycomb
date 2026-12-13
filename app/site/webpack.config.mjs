// Builds the demo site into dist/: the landing page (index.html), the Grafana panel demo
// (grafana/) with the data, models and terrain of app/grafana's development dashboards,
// and the shared assets. `yarn stage:caspian` adds the Caspian app under caspian/.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import CopyWebpackPlugin from 'copy-webpack-plugin';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import MiniCssExtractPlugin from 'mini-css-extract-plugin';

import { packageGroups, readmeExample } from './scripts/packages.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const grafanaApp = path.join(repo, 'app/grafana');
const require = createRequire(import.meta.url);
const grafanaUiPublic = path.join(path.dirname(require.resolve('@grafana/ui/package.json')), 'dist/public');

/** Fails the build when the Git LFS files of the demo were not pulled (pointer files instead). */
function assertLfsPulled(dir) {
    for (const name of readdirSync(dir)) {
        const head = readFileSync(path.join(dir, name)).subarray(0, 40).toString();
        if (head.startsWith('version https://git-lfs')) {
            throw new Error(`${path.relative(repo, path.join(dir, name))} is a Git LFS pointer: run \`git lfs pull\` first.`);
        }
    }
}

export default (_env, argv) => {
    const production = argv.mode !== 'development';
    const demoAssets = path.join(grafanaApp, 'demo-assets');
    if (existsSync(demoAssets)) {
        assertLfsPulled(demoAssets);
    }

    return {
        context: here,
        mode: production ? 'production' : 'development',
        // No source maps in production: the Grafana bundle's alone is ~12 MB on Pages.
        devtool: production ? false : 'eval-cheap-module-source-map',
        entry: {
            landing: './src/landing.ts',
            grafana: './src/grafana/index.tsx',
        },
        output: {
            path: path.join(here, 'dist'),
            // Relative to each page, so the site works under any base path (/honeycomb/ on Pages).
            publicPath: 'auto',
            filename: 'assets/[name].[contenthash:8].js',
            chunkFilename: 'assets/[name].[contenthash:8].js',
            assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
            clean: { keep: /^caspian\// },
        },
        module: {
            rules: [
                {
                    test: /\.[tj]sx?$/,
                    include: path.join(here, 'src'),
                    use: {
                        loader: 'swc-loader',
                        options: {
                            jsc: {
                                target: 'es2020',
                                parser: { syntax: 'typescript', tsx: true },
                                transform: { react: { runtime: 'automatic' } },
                            },
                        },
                    },
                },
                {
                    test: /\.css$/,
                    use: [MiniCssExtractPlugin.loader, { loader: 'css-loader', options: { url: false } }],
                },
            ],
        },
        resolve: {
            extensions: ['.tsx', '.ts', '.js'],
        },
        performance: {
            // The demo's models and terrains are large by nature; only flag the code.
            assetFilter: (file) => /\.(js|css)$/.test(file),
            maxAssetSize: 8 * 1024 * 1024,
            maxEntrypointSize: 8 * 1024 * 1024,
        },
        plugins: [
            new MiniCssExtractPlugin({ filename: 'assets/[name].[contenthash:8].css' }),
            new HtmlWebpackPlugin({
                template: './src/index.html',
                filename: 'index.html',
                chunks: ['landing'],
                templateParameters: {
                    groups: packageGroups(repo),
                    example: readmeExample(path.join(repo, 'pkg/grafana/README.md')),
                },
            }),
            new HtmlWebpackPlugin({
                template: './src/grafana/index.html',
                filename: 'grafana/index.html',
                chunks: ['grafana'],
            }),
            new CopyWebpackPlugin({
                patterns: [
                    // The demo reads the provisioned dashboards as they are, so it shows what they show.
                    { from: path.join(grafanaApp, 'provisioning/dashboards/*.json'), to: 'grafana/dashboards/[name][ext]' },
                    { from: path.join(grafanaApp, 'dev/data/drive.csv'), to: 'grafana/data/drive.csv' },
                    { from: demoAssets, to: 'grafana/demo-assets', noErrorOnMissing: !production },
                    // @grafana/ui loads its icons from `${window.__grafana_build_path__}img/icons/`.
                    { from: path.join(grafanaUiPublic, 'img/icons'), to: 'grafana/img/icons' },
                    // Icons the panel uses that @grafana/ui does not ship (see icons/README.md).
                    { from: 'icons', to: 'grafana/img/icons', globOptions: { ignore: ['**/README.md'] } },
                    { from: path.join(repo, 'docs/*.png'), to: 'img/[name][ext]' },
                    { from: path.join(grafanaApp, 'src/img/logo.svg'), to: 'img/logo.svg' },
                ],
            }),
        ],
    };
};
