import { Schema, SchemaFactory, Prop } from "@nestjs/mongoose";
import mongoose, { HydratedDocument } from "mongoose";
import { User } from "./userSchema";

export type OrderDocument = HydratedDocument<Order>

// One line of an order: the name and the price are copied from the product at the time of the purchase.
export interface OrderLine {
    productId: string
    name: string
    price: number
    quantity: number
}

@Schema({timestamps: true})

export class Order{
    @Prop({required: true, type: mongoose.Types.ObjectId, ref: "users" })
    userid: User

    @Prop({required: true})
    userName: string

    @Prop({required: true})
    products: OrderLine[]

    @Prop({required: true})
    totalPrice: number
} 

export const OrderSchema = SchemaFactory.createForClass(Order);