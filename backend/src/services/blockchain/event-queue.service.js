const queue = [];
const queuedIds = new Set();

export function enqueue(eventId) {
    if(typeof eventId !== "string") {
        throw new Error ("invalid event id");
    }
    if (typeof eventId !== "string" || !eventId.trim()) {
        throw new Error("Invalid event ID");
    }
    const isExist = queuedIds.has(eventId);

    if(isExist){
        throw new Error("already exist");
    }
    queuedIds.add(eventId);
    
    queue.push(eventId)
}

export function dequeue() {
    const oldest = queue.shift();
    return oldest;
}

export function complete(eventId) {
    queuedIds.delete(eventId);
}

export function size() {
    return queue.length;
}
