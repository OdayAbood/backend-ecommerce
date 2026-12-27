import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsMongoId, Max, Min, ValidateNested } from 'class-validator';

// The client sends WHAT it wants to buy. Prices are read from the database.
export class OrderItemDto {
    @IsMongoId()
    productId: string;

    @IsInt()
    @Min(1)
    @Max(1000)
    quantity: number;
}

export class CreateOrderDto {
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(50)
    @ValidateNested({ each: true })
    @Type(() => OrderItemDto)
    products: OrderItemDto[];
}
