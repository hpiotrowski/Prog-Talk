async function isApproved(req,res,next){
    try {
        const user = await User.findById(req.user.id);
        if(!user){return res.status(401).json({message:'Unauthorized'})}
        if(user.registrationStatus !== 'approved'){return res.status(403).json({message:'Unauthorized'})}
        next();
    } catch (error) {
        console.error('Błąd:', error);
        res.status(500).json({error:'Server error'});
    }
}
module.exports = isApproved;