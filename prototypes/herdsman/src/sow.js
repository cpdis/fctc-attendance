// What grows on one tile, worked out in the worker.
/** Gives back `what`, which the page finds as `tile.sown`, and `send`, the buffers in it, which move to the page without being copied. */
export function sow(tile, trees) { return {what: null, send: []} }
