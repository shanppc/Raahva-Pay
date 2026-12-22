import { prisma } from "../../config/database.js";


export async function allQuotes(userId) {
    const quotes = await prisma.rampRequest.findMany({
        where: {
            userId
        },

        omit: {
            id: true,
            userId: true,
            chainId: true,
            contractAddress: true,
            createdAt: true,
            updatedAt: true,
            extensionCount: true
        },

        orderBy: {
            createdAt: "desc",
        }
    });

    return quotes;
}

export async function quote(userId, quoteId) {
    const Quote = await prisma.rampRequest.findMany({
        where: {
            userId: userId,
            onChainQuoteId: quoteId
        },
        omit: {
            id: true,
            userId: true,
            chainId: true,
            contractAddress: true,
            createdAt: true,
            updatedAt: true,
            extensionCount: true
        },
    });

    return Quote;
}

