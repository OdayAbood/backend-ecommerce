// The client sends WHAT it wants to buy. Prices are read from the database.
export class OrderItemDto {
    productId: string;
    quantity: number;
}

export class CreateOrderDto {
    products: OrderItemDto[];
}
