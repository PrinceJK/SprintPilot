const key = process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY;
if (key && !/^tpk_[a-zA-Z0-9_-]+$/.test(key)) throw Error("Expected a public TensorPass site key.");
export default { devIndicators: false };
