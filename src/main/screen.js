const { desktopCapturer, screen } = require('electron');

const MAX_CAPTURE_WIDTH = 1920;
const MAX_CAPTURE_HEIGHT = 1080;
const JPEG_QUALITY = 82;

/**
 * Capture a screenshot of the display currently hosting the overlay window
 * (or the primary display) using Electron desktopCapturer.
 */
async function captureCurrentScreen(win) {
    const targetDisplay = win && !win.isDestroyed()
        ? screen.getDisplayMatching(win.getBounds())
        : screen.getPrimaryDisplay();

    const scale = targetDisplay?.scaleFactor || 1;
    const rawW = Math.round((targetDisplay?.size?.width || 1280) * scale);
    const rawH = Math.round((targetDisplay?.size?.height || 720) * scale);
    const width = Math.max(320, Math.min(MAX_CAPTURE_WIDTH, rawW));
    const height = Math.max(240, Math.min(MAX_CAPTURE_HEIGHT, rawH));

    const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width, height },
    });

    if (!sources || sources.length === 0) {
        throw new Error('No screen source available for capture.');
    }

    const displayId = String(targetDisplay?.id ?? '');
    const source = sources.find((s) => String(s.display_id) === displayId) || sources[0];

    if (!source.thumbnail || source.thumbnail.isEmpty()) {
        throw new Error(
            'Screen capture returned an empty image. Ensure screen recording permission is granted and the desktop session is active.',
        );
    }

    const size = source.thumbnail.getSize();
    const jpeg = source.thumbnail.toJPEG(JPEG_QUALITY);

    return {
        mimeType: 'image/jpeg',
        base64: jpeg.toString('base64'),
        width: size.width,
        height: size.height,
    };
}

module.exports = {
    captureCurrentScreen,
};
