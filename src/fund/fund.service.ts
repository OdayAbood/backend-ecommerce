import { Injectable, Logger } from '@nestjs/common';
import { errorResponse } from 'src/common/errors';
import { CreateFundDto } from './dto/create-fund.dto';
import { Fund, FundDocument } from 'src/schemas/fund.schema';
import { Card, CardDocument } from 'src/schemas/card.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

@Injectable()
export class FundService {
  private readonly logger = new Logger(FundService.name);
  constructor( @InjectModel(Fund.name) private fundModel: Model<FundDocument>,
  @InjectModel(Card.name) private cardModel: Model<CardDocument>
){}

  // NOTE: this is a SIMULATED top up (there is no real payment provider behind it).
  async create(createFundDto: CreateFundDto, user) {
    const fund = createFundDto?.fund;
    if(typeof fund !== 'number' || !Number.isFinite(fund) || fund <= 0){
      return { success: false, message: "The Fund Should Be A Positive Number"};
    }
    if(!user.haveCard) return { success: false, message: " you do not have a card to add fund"}
    try{
      // One atomic $inc: no read then write, so two top ups at the same time can not overwrite each other.
      const card = await this.cardModel.findOneAndUpdate(
        { userid: user._id },
        { $inc: { availableBalance: fund } },
        { new: true },
      );
      if(!card) return { success: false, message: " You Do Not Have A Card"}

      const newFund = await this.fundModel.create({ fund, cardid: card._id, status: "Completed" });
      return { success: true, message: "your fund add it to your card", fund: newFund, balance: card.availableBalance}
    }
    catch(err){
      return errorResponse(this.logger, err)
    }
  }

  async findAll(user) {
    try{
      const card  = await this.cardModel.findOne({userid: user._id})
    if(!card) return { success: false, message: " You Do Not Have A Card"}
    const funds = await this.fundModel.find({cardid: card._id, deleted: false})
    if(funds.length === 0) return { success: false, message: "You Do Not Do Asking For Any Funds"}
    return { success: true, message: " Here IS All Your Funds", funds}
    }
    catch(err){
      return errorResponse(this.logger, err)
    }

  }

  async remove(id: string, user) {
    if(!Types.ObjectId.isValid(id)) return { success: false, message: "Invalid Fund Id"}
    try {
      const card = await this.cardModel.findOne({userid: user._id});
      if(!card) return { success: false, message: " You Do Not Have A Card"}

      // The filter contains cardid: a user can only delete funds that belong to HIS card.
      const fund = await this.fundModel.findOneAndUpdate(
        { _id: id, cardid: card._id },
        { deleted: true },
        { new: true },
      );
      if(!fund) return { success: false, message: `There Is No Fund Match With This Id: ${id}`}
      return { success: true, message: " The Fund Delet it Correctly", fund}
    }
     catch(err){
      return errorResponse(this.logger, err)
     }
  }
}
