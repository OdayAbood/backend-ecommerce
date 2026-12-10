import { Injectable, Logger } from '@nestjs/common';
import { errorResponse } from 'src/common/errors';
import { CreateOrderDto } from './dto/create-order.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Order, OrderDocument, OrderLine } from 'src/schemas/orderSchema';
import { Model, Types } from 'mongoose';
import { Card, CardDocument } from 'src/schemas/card.schema';
import { Product, ProductDocument } from 'src/schemas/productSchema';

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);
  constructor(@InjectModel(Order.name) private orderModel: Model<OrderDocument>,
  @InjectModel(Card.name) private cardModel: Model<CardDocument>,
  @InjectModel(Product.name) private productModel: Model<ProductDocument>
){}

  async create(createOrderDto: CreateOrderDto, user) {
    if(!user.haveCard) return {success: false, message: "You Do Not Have A Card To Buy Product/s"}

    const items = createOrderDto?.products;
    if(!Array.isArray(items) || items.length === 0){
      return {success: false, message: "You do not have products to create order"}
    }

    // The client only says WHICH product and HOW MANY. The price is never taken from the client.
    // The same product sent twice is merged into one line.
    const wanted = new Map<string, number>();
    for(const item of items){
      const id = item?.productId;
      const quantity = item?.quantity;
      if(typeof id !== 'string' || !Types.ObjectId.isValid(id) || !Number.isInteger(quantity) || quantity < 1){
        return {success: false, message: "Every Item Needs A Valid productId And A Quantity Of At Least 1"}
      }
      wanted.set(id, (wanted.get(id) ?? 0) + quantity);
    }

    try{
      const products = await this.productModel.find({ _id: { $in: [...wanted.keys()] } });
      if(products.length !== wanted.size){
        return {success: false, message: "One Or More Products Do Not Exist"}
      }

      const lines: OrderLine[] = products.map((product) => ({
        productId: String(product._id),
        name: String(product.name),
        price: Number(product.price),
        quantity: wanted.get(String(product._id)) as number,
      }));
      if(lines.some((line) => !(line.price > 0))){
        return {success: false, message: "A Product Has An Invalid Price"}
      }
      const totalPrice = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

      // 1) Take the stock. Each update only matches if there is enough stock (atomic per product).
      const taken: OrderLine[] = [];
      for(const line of lines){
        const updated = await this.productModel.findOneAndUpdate(
          { _id: line.productId, amount: { $gte: line.quantity } },
          { $inc: { amount: -line.quantity } },
          { new: true },
        );
        if(!updated){
          await this.giveStockBack(taken);
          return {success: false, message: `Not Enough Stock For ${line.name}`}
        }
        taken.push(line);
      }

      // 2) Take the money. The update only matches if the balance is enough (atomic).
      const card = await this.cardModel.findOneAndUpdate(
        { userid: user._id, availableBalance: { $gte: totalPrice } },
        { $inc: { availableBalance: -totalPrice } },
        { new: true },
      );
      if(!card){
        await this.giveStockBack(taken);
        return { success: false, message: " You Do Not Have Enough Money To Afford This Order"}
      }

      // 3) Only now the order is saved. If saving fails, undo the payment and the stock.
      try{
        const order = await this.orderModel.create({
          userid: user._id,
          userName: user.name,
          products: lines,
          totalPrice,
        });
        return {success: true, message: "The Order Created Correctly", order, balance: card.availableBalance}
      }
      catch(err){
        await this.cardModel.findOneAndUpdate({ userid: user._id }, { $inc: { availableBalance: totalPrice } });
        await this.giveStockBack(taken);
        throw err;
      }
    }
    catch(err){
      return errorResponse(this.logger, err)
    }
  }

  async findAll( user ) {

    const  id = user._id;
    try {
      const orders = await this.orderModel.find({userid: id});
      if(orders.length){
        return {success: true, message: "Here Are all Your Orders", orders}
      }
      return { success: false, message: "There Is No Order Yet"}
    }
    catch(err){
      return errorResponse(this.logger, err)
    }

  }

  private async giveStockBack(lines: OrderLine[]) {
    for(const line of lines){
      await this.productModel.findOneAndUpdate(
        { _id: line.productId },
        { $inc: { amount: line.quantity } },
      );
    }
  }

}
