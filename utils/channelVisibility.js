import Channel from '../models/channel.js';

export const getPrivateChannelOwnerIds = async () => {
  const owners = await Channel.aggregate([
    {
      $group: {
        _id: '$owner',
        hasPublicChannel: {
          $max: {
            $cond: [{ $eq: ['$privacy', 'public'] }, 1, 0],
          },
        },
      },
    },
    { $match: { hasPublicChannel: 0 } },
    { $project: { _id: 1 } },
  ]);

  return owners.map(({ _id }) => String(_id));
};
