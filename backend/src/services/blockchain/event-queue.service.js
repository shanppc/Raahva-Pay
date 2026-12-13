const queue = [];
const queuedIds = new Set();
const waiters = [];

export function enqueue(eventId) {
    if(typeof eventId !== "string") {
        throw new Error ("invalid event id");
    }
    const isExist = queuedIds.has(eventId);

    if(isExist){
        throw new Error("already exist");
    }
    queuedIds.add(eventId);
    
    queue.push(eventId);

    const waiter = waiters.shift();

    if (waiter) {
        waiter(queue.shift());
    }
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


export function waitForEvent() {
    if (queue.length > 0) {
        return Promise.resolve(queue.shift());
    }

    return new Promise((resolve) => {
        waiters.push(resolve);
    });
}