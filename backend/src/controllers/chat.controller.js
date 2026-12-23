export function createChatController({ chatService }) {
  return {
    async create(req, res, next) {
      try {
        const result = await chatService.postMessage({
          userId: req.user.id,
          matchId: req.params.id,
          text: req.body.text,
        });
        return res.status(201).json(result);
      } catch (err) {
        return next(err);
      }
    },

    async list(req, res, next) {
      try {
        const result = await chatService.getRecentMessages(
          req.params.id,
          req.query.limit
        );
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },
  };
}
